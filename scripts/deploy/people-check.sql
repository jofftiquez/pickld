-- Read-only check for scripts/deploy/logs.sh: runs Discover's reads (DiscoverView: useDiscover, useExplore) and the
-- Other profile's reads (useProfile: fetchProfile) as one user, the way PostgREST does (role authenticated, their
-- id in the JWT claims), and prints row counts or the error each read hits. Profiles are checked for up to 12 of
-- the authors the user reads, numbered, never named. Only counts, flags and error messages are printed; nothing is
-- written (logs.sh drops the ids in _ids, which it uses for the REST probe). logs.sh fills in __USERNAME__ (checked against ^[a-z0-9_.]+$).
do $$
declare
  me uuid;
  a record;
  i int := 0;
  out jsonb := '{}';
  per jsonb;
  n int;
  authors uuid[];
begin
  select id into me from public.profiles where username = '__USERNAME__';
  if me is null then
    perform set_config('pickld.check', '{"error": "no such username"}', false);
    return;
  end if;
  select coalesce(array_agg(author_id order by created_at desc), '{}') into authors
    from (select author_id, created_at from public.follows where reader_id = me and author_id <> me
          order by created_at desc limit 12) f;

  -- What Discover could list for them at all (as the database owner).
  out := jsonb_build_object(
    'me_in_discover', public.in_discover(me),
    'authors_they_read', (select count(*) from public.follows where reader_id = me and author_id <> me),
    'active_profiles', (select count(*) from public.profiles where status = 'active'),
    'in_discover_profiles', (select count(*) from public.profiles p where public.in_discover(p.id)),
    'active_no_birthday', (select count(*) from public.profiles where status = 'active' and birthday is null),
    'active_not_discoverable', (select count(*) from public.profiles where status = 'active' and not discoverable),
    'everyone_live_moments_not_read', (select count(*) from public.moments m where m.status = 'live'
       and m.visibility = 'everyone' and m.hidden_at is null and m.user_id <> me
       and not exists (select 1 from public.follows fo where fo.reader_id = me and fo.author_id = m.user_id)),
    'everyone_live_moments_not_read_in_discover', (select count(*) from public.moments m where m.status = 'live'
       and m.visibility = 'everyone' and m.hidden_at is null and m.user_id <> me and public.in_discover(m.user_id)
       and not exists (select 1 from public.follows fo where fo.reader_id = me and fo.author_id = m.user_id)),
    'everyone_published_jars_not_read', (select count(*) from public.jars j where j.published_at is not null
       and j.visibility = 'everyone' and j.user_id <> me
       and not exists (select 1 from public.follows fo where fo.reader_id = me and fo.author_id = j.user_id)),
    'moments_by_visibility', (select coalesce(jsonb_object_agg(visibility, s.c), '{}') from (select visibility, count(*) c
       from public.moments where status = 'live' group by visibility) s));

  -- Each author's data as the database owner, before switching role.
  for a in select u.id, u.ord from unnest(authors) with ordinality as u(id, ord) loop
    out := out || jsonb_build_object('author_' || a.ord, jsonb_build_object(
      'status', (select status from public.profiles where id = a.id),
      'is_private', (select is_private from public.profiles where id = a.id),
      'jars_with_moments', (select count(*) from public.jars where user_id = a.id and moment_count > 0),
      'published_jars', (select count(*) from public.jars where user_id = a.id and published_at is not null),
      'jars_by_visibility', (select coalesce(jsonb_object_agg(visibility, s.c), '{}') from (select visibility, count(*) c
         from public.jars where user_id = a.id group by visibility) s),
      'live_moments', (select count(*) from public.moments where user_id = a.id and status = 'live'),
      'live_moments_they_may_see', (select count(*) from public.moments m where m.user_id = a.id and m.status = 'live'
         and public.can_view_moment(me, m)),
      'jars_they_may_see', (select count(*) from public.jars j where j.user_id = a.id and public.can_view_jar(me, j))));
  end loop;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', me, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', me::text, true);
  execute 'set local role authenticated';

  begin
    select count(*) into n from public.discover_moments_page();
    out := out || jsonb_build_object('as_them_discover_moments', n);
  exception when others then out := out || jsonb_build_object('as_them_discover_moments', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.discover_jars_page();
    out := out || jsonb_build_object('as_them_discover_jars', n);
  exception when others then out := out || jsonb_build_object('as_them_discover_jars', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.suggested_authors(10);
    out := out || jsonb_build_object('as_them_suggested_authors', n);
  exception when others then out := out || jsonb_build_object('as_them_suggested_authors', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.full_jars_today(12);
    out := out || jsonb_build_object('as_them_full_jars_today', n);
  exception when others then out := out || jsonb_build_object('as_them_full_jars_today', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.moments_feed_page();
    out := out || jsonb_build_object('as_them_moments_feed', n);
  exception when others then out := out || jsonb_build_object('as_them_moments_feed', sqlstate || ' ' || sqlerrm);
  end;

  -- fetchProfile's reads, one author at a time; any error here makes the app show the profile as failed.
  for a in select u.id, u.ord from unnest(authors) with ordinality as u(id, ord) loop
    per := '{}';
    begin
      select count(*) into n from (select id, username, display_name, bio, lid_color, reader_count, author_count,
        jar_count, is_private, public_member_number from public.profiles where id = a.id) x;
      per := per || jsonb_build_object('profile', n);
    exception when others then per := per || jsonb_build_object('profile', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from (select id, user_id, local_date, tz, moment_count, visible_count, like_count,
        comment_count, public.resolved_cover_id(j) from public.jars j where user_id = a.id and moment_count > 0
        order by local_date desc limit 30) x;
      per := per || jsonb_build_object('jars', n);
    exception when others then per := per || jsonb_build_object('jars', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from (select m.id from public.moments m where m.status = 'live' and m.jar_id in
        (select id from public.jars where user_id = a.id and moment_count > 0 order by local_date desc limit 30)) x;
      per := per || jsonb_build_object('moments', n);
    exception when others then per := per || jsonb_build_object('moments', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from public.profile_moments(a.id);
      per := per || jsonb_build_object('profile_moments', n);
    exception when others then per := per || jsonb_build_object('profile_moments', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from public.follows where (reader_id = me and author_id = a.id)
        or (reader_id = a.id and author_id = me);
      per := per || jsonb_build_object('follows', n);
    exception when others then per := per || jsonb_build_object('follows', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from public.mutes where muted_id = a.id;
      per := per || jsonb_build_object('mutes', n);
    exception when others then per := per || jsonb_build_object('mutes', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from public.follow_requests where reader_id = me and author_id = a.id;
      per := per || jsonb_build_object('requests', n);
    exception when others then per := per || jsonb_build_object('requests', sqlstate || ' ' || sqlerrm);
    end;
    begin
      per := per || jsonb_build_object('needs_approval', public.needs_reader_approval(a.id));
    exception when others then per := per || jsonb_build_object('needs_approval', sqlstate || ' ' || sqlerrm);
    end;
    begin
      select count(*) into n from public.together_moments where user_id = a.id and status = 'approved';
      per := per || jsonb_build_object('together', n);
    exception when others then per := per || jsonb_build_object('together', sqlstate || ' ' || sqlerrm);
    end;
    out := out || jsonb_build_object('as_them_profile_' || a.ord, per);
  end loop;

  execute 'reset role';
  out := out || jsonb_build_object('_ids', jsonb_build_object('author_1', authors[1]));
  perform set_config('pickld.check', out::text, false);
end $$;

select current_setting('pickld.check')::jsonb as check;
