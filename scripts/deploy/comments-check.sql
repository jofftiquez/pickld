-- Read-only check for scripts/deploy/logs.sh: runs the Comments screen's reads (useJarPage, useComments,
-- useCommentMoment) as one user, the way PostgREST does (role authenticated, their id in the JWT claims), on
-- their newest jar and its newest live moment, and prints row counts or the error each read hits. Only counts
-- and error messages leave the database; nothing is written. logs.sh fills in __USERNAME__ (checked against ^[a-z0-9_.]+$).
do $$
declare
  me uuid;
  jar uuid;
  mom uuid;
  lc public.comments;
  out jsonb := '{}';
  n int;
begin
  select id into me from public.profiles where username = '__USERNAME__';
  if me is null then
    perform set_config('pickld.check', '{"error": "no such username"}', false);
    return;
  end if;
  select id into jar from public.jars where user_id = me order by local_date desc limit 1;
  select id into mom from public.moments where jar_id = jar and status = 'live' order by added_at desc limit 1;
  out := jsonb_build_object(
    'jars', (select count(*) from public.jars where user_id = me),
    'comments_on_their_jars', (select count(*) from public.comments c join public.jars j on j.id = c.jar_id where j.user_id = me),
    'comments_by_them', (select count(*) from public.comments where user_id = me),
    'comments_in_production', (select count(*) from public.comments),
    'newest_jar_comment_count', (select comment_count from public.jars where id = jar),
    'newest_moment_comment_count', (select comment_count from public.moments where id = mom));

  -- The newest comment on their jars, wherever it is: hidden until fn:moderate shows it (0016), so a lost
  -- check leaves it with its author only.
  select c.* into lc from public.comments c join public.jars j on j.id = c.jar_id
    where j.user_id = me order by c.created_at desc limit 1;
  if lc.id is not null then
    out := out || jsonb_build_object('latest_comment', jsonb_build_object(
      'is_hidden', lc.is_hidden,
      'deleted', lc.deleted_at is not null,
      'on_moment', lc.moment_id is not null,
      'is_reply', lc.parent_id is not null,
      'minutes_old', (extract(epoch from now() - lc.created_at) / 60)::int,
      'on_newest_jar', lc.jar_id = jar,
      'jar_comment_count', (select comment_count from public.jars where id = lc.jar_id),
      'moment_comment_count', (select comment_count from public.moments where id = lc.moment_id),
      'commenter_status', (select status from public.profiles where id = lc.user_id),
      'blocked_between', public.is_blocked_between(me, lc.user_id),
      'moderation_items', (select coalesce(jsonb_agg(jsonb_build_object('source', source, 'status', status)), '[]')
        from public.moderation_items where comment_id = lc.id)));
  end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', me, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', me::text, true);
  execute 'set local role authenticated';

  begin
    select count(*) into n from public.jars where id = jar;
    out := out || jsonb_build_object('as_them_jar', n);
  exception when others then out := out || jsonb_build_object('as_them_jar', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.moments where jar_id = jar and status = 'live';
    out := out || jsonb_build_object('as_them_jar_moments', n);
  exception when others then out := out || jsonb_build_object('as_them_jar_moments', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.reactions where user_id = me;
    out := out || jsonb_build_object('as_them_reactions', n);
  exception when others then out := out || jsonb_build_object('as_them_reactions', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.comments c left join public.profiles p on p.id = c.user_id
      where c.jar_id = jar and c.moment_id is null;
    out := out || jsonb_build_object('as_them_jar_thread', n);
  exception when others then out := out || jsonb_build_object('as_them_jar_thread', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.comments c left join public.profiles p on p.id = c.user_id
      where c.jar_id = jar and c.moment_id = mom;
    out := out || jsonb_build_object('as_them_moment_thread', n);
  exception when others then out := out || jsonb_build_object('as_them_moment_thread', sqlstate || ' ' || sqlerrm);
  end;
  begin
    select count(*) into n from public.moment_jar(jar);
    out := out || jsonb_build_object('as_them_moment_jar', n);
  exception when others then out := out || jsonb_build_object('as_them_moment_jar', sqlstate || ' ' || sqlerrm);
  end;

  if lc.id is not null then
    begin
      select count(*) into n from public.comments where id = lc.id;
      out := out || jsonb_build_object('as_them_latest_comment', n);
    exception when others then out := out || jsonb_build_object('as_them_latest_comment', sqlstate || ' ' || sqlerrm);
    end;
  end if;

  execute 'reset role';
  perform set_config('pickld.check', out::text, false);
end $$;

select current_setting('pickld.check')::jsonb as check;
