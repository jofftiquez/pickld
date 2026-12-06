-- 0195 — Who liked, and People @name reads (design study #2 and #12). Additive: two read-only functions. No table,
-- column or row changes.
--
-- * who_liked(target, target_id): the people who liked the caller's own moment or jar, newest first, for the
--   owner's "Liked by" sheet: names, never a score. Anyone else, and anon, gets nothing. Inactive accounts and
--   anyone blocked either way are left out, as in every other list.
-- * people_they_read(author): after you start reading someone, a short list of people they read, newest first
--   (when they started reading them), so suggestions go through people you chose (AGENTS.md "Discover goes
--   through your network"). Only for an author the caller already reads (approved); only people in Discover
--   (in_discover, 0150: active, Show me in Discover on, 18 or older); never the caller, someone they already
--   read or asked to read, or anyone blocked between any two of the three. No counts and no ranking.

-- ---------------------------------------------------------------- who_liked
create or replace function public.who_liked(p_target target_type, p_target_id uuid)
returns table (id uuid, username text, display_name text, avatar_path text, liked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, r.created_at
  from reactions r
  join profiles p on p.id = r.user_id
  where r.target = p_target
    and r.target_id = p_target_id
    and auth.uid() is not null
    and (
      (p_target = 'moment' and exists (select 1 from moments m where m.id = p_target_id and m.user_id = auth.uid()))
      or (p_target = 'jar' and exists (select 1 from jars j where j.id = p_target_id and j.user_id = auth.uid()))
    )
    and p.status = 'active'
    and not is_blocked_between(auth.uid(), p.id)
  order by r.created_at desc, p.username
  limit 200
$$;
revoke execute on function public.who_liked(target_type, uuid) from public, anon;
grant execute on function public.who_liked(target_type, uuid) to authenticated;
comment on function public.who_liked(target_type, uuid) is
  'Who liked the caller''s own moment or jar, newest first; empty for anyone else (0195).';

-- ---------------------------------------------------------------- people_they_read
create or replace function public.people_they_read(p_author uuid, max_count int default 10)
returns table (id uuid, username text, display_name text, avatar_path text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username::text, p.display_name, p.avatar_path
  from follows theirs
  join profiles p on p.id = theirs.author_id
  where theirs.reader_id = p_author
    and exists (select 1 from follows mine where mine.reader_id = auth.uid() and mine.author_id = p_author)
    and p.id <> auth.uid()
    and in_discover(p.id)
    and not is_blocked_between(auth.uid(), p_author)
    and not is_blocked_between(auth.uid(), p.id)
    and not is_blocked_between(p_author, p.id)
    and not exists (select 1 from follows f where f.reader_id = auth.uid() and f.author_id = p.id)
    and not exists (select 1 from follow_requests q where q.reader_id = auth.uid() and q.author_id = p.id)
  order by theirs.created_at desc, p.username
  limit least(greatest(coalesce(people_they_read.max_count, 10), 1), 20)
$$;
revoke execute on function public.people_they_read(uuid, int) from public, anon;
grant execute on function public.people_they_read(uuid, int) to authenticated;
comment on function public.people_they_read(uuid, int) is
  'People an author the caller reads reads, newest first, only those in Discover and not read yet (0195).';
