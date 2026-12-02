-- 0186 — The Moments timeline shows each moment's two newest comments under its photo (Joff, Dec 2: feed redesign).
-- Additive only: one new read-only function. Nothing is dropped, renamed or changed.
--
-- Security invoker, so comments_select (RLS) decides what the viewer reads exactly as on the Comments screen: the
-- moment's own visibility (can_view_comment_thread), no deleted comments, no comments between blocked users. Comments
-- still being checked are left out here even for their author, so a preview only ever shows checked words.

create function public.moment_comment_previews(moment_ids uuid[])
returns table (
  moment_id uuid,
  comment_id uuid,
  body text,
  created_at timestamptz,
  author_username text,
  author_display_name text
)
language sql stable security invoker set search_path = public as $$
  select m.id, c.id, c.body, c.created_at, p.username, p.display_name
  -- One timeline page asks for 20 moments; more than 50 is never needed.
  from unnest(moment_ids[1:50]) as m(id)
  cross join lateral (
    select c.id, c.body, c.created_at, c.user_id
    from comments c
    where c.moment_id = m.id and not c.is_hidden
    order by c.created_at desc, c.id desc
    limit 2
  ) c
  join profiles p on p.id = c.user_id
$$;
comment on function public.moment_comment_previews(uuid[]) is
  'The two newest checked comments the viewer may read on each moment, for the Moments timeline (0186).';
revoke execute on function public.moment_comment_previews(uuid[]) from public, anon;
grant execute on function public.moment_comment_previews(uuid[]) to authenticated;
