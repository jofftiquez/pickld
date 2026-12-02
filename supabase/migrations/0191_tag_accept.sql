-- 0191 — Accepting a tag is enough. Additive: replaces request_together (0177) and taggable_people (0172); no
-- table or column is dropped.
--
-- The rules (decided by Joff, replacing 0177's "asked, then agreed"):
--   * The author agreed when they tagged the person, so the tagged person's yes is the only one needed: Add to
--     profile (request_together) puts the moment on their Together page at once. The author isn't asked and
--     isn't told. Everything else in 0177 stands: only someone tagged right now, only while the moment is live,
--     not hidden and not Only me; the author can still take it off later (remove_together), which is final.
--   * Requests already waiting for the author's answer are approved here, and their notifications go: the
--     author tagged those people and the tagged person said yes, so nobody is left waiting on a step that no
--     longer exists.
--   * The @ list puts the caller's close friends (0179) first, then usernames that start with what was typed,
--     then A–Z. Still mutual readers only, and never ranked by engagement (rule 15).

-- ---------------------------------------------------------------- accepting a tag
create or replace function public.request_together(p_moment uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  m moments;
  existing text;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select * into m from moments where id = p_moment;
  if m.id is null
     or not exists (select 1 from moment_tags
                    where moment_id = p_moment and tagged_id = auth.uid() and removed_at is null)
     or not can_view_moment(auth.uid(), m) then
    raise exception 'not tagged on that moment' using errcode = '42501';
  end if;
  if m.status <> 'live' or m.hidden_at is not null or m.visibility = 'only_me' then
    raise exception 'that moment isn''t shared' using errcode = '22023';
  end if;
  select status into existing from together_moments where moment_id = p_moment and user_id = auth.uid();
  if existing = 'requested' then
    -- Asked before 0191: the yes is enough now.
    update together_moments set status = 'approved', decided_at = now()
    where moment_id = p_moment and user_id = auth.uid();
    delete from notifications where type = 'together_request' and moment_id = p_moment and actor_id = auth.uid();
    return 'approved';
  elsif existing is not null then
    return existing; -- already added, or the author took it back (final)
  end if;
  insert into together_moments (moment_id, user_id, author_id, status, decided_at)
  values (p_moment, auth.uid(), m.user_id, 'approved', now());
  return 'approved';
end $$;
revoke execute on function public.request_together(uuid) from public, anon;
grant execute on function public.request_together(uuid) to authenticated;

-- Requests still waiting on an author: approved, and the author's request notifications go.
update public.together_moments set status = 'approved', decided_at = now() where status = 'requested';
delete from public.notifications where type = 'together_request';

-- ---------------------------------------------------------------- the @ list
-- Same people as 0172; the return type gains close_friend (the list marks them), so the function is made again.
drop function public.taggable_people(text, int);
create function public.taggable_people(p_query text default '', p_limit int default 20)
returns table (id uuid, username text, display_name text, avatar_path text, close_friend boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, cf.friend_id is not null
  from follows f
  join follows back on back.reader_id = f.author_id and back.author_id = f.reader_id
  join profiles p on p.id = f.author_id and p.status = 'active'
  left join close_friends cf on cf.owner_id = auth.uid() and cf.friend_id = p.id
  where f.reader_id = auth.uid()
    and not is_blocked_between(auth.uid(), p.id)
    and (coalesce(trim(p_query), '') = ''
         or p.username ilike ltrim(trim(p_query), '@') || '%'
         or p.display_name ilike '%' || trim(p_query) || '%')
  order by cf.friend_id is not null desc, (p.username ilike ltrim(trim(p_query), '@') || '%') desc, p.username
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
revoke execute on function public.taggable_people(text, int) from public, anon;
grant execute on function public.taggable_people(text, int) to authenticated;
