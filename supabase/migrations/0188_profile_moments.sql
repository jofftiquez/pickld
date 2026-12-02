-- 0188 — A profile's Moments tab shows every moment the viewer may see, as the Moments timeline does (Joff, Dec 2:
-- friends' profiles were empty while their moments were in his timeline).
-- Additive only: one new read-only function. Nothing is dropped, renamed or changed.
--
-- A moment is visible on its own as soon as it is live (can_view_moment, D-48), but its jar only once the owner
-- publishes it (can_view_jar), and jars RLS hides an unpublished jar's tz and local_date. The profile built its
-- Moments tab from the jars it could read, so the moments of someone who posts without publishing never showed.
-- This returns the person's live moments that can_view_moment lets the caller see, with their jar's zone and
-- date (as moments_feed_page does), newest added first. Who sees what is unchanged: the same rule as the
-- timeline, the moments RLS and fn:photo-urls.

create function public.profile_moments(p_author uuid, max_count int default 240)
returns table (
  moment_id uuid,
  jar_id uuid,
  slot slot,
  status text,
  visibility jar_visibility,
  is_backfilled boolean,
  caption text,
  captured_at timestamptz,
  added_at timestamptz,
  edits jsonb,
  like_count int,
  comment_count int,
  jar_tz text,
  jar_local_date date
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'sign in to see profiles' using errcode = '42501';
  end if;

  return query
  select m.id, m.jar_id, m.slot, m.status::text, m.visibility, m.is_backfilled, m.caption, m.captured_at,
         m.added_at, m.edits, m.like_count, m.comment_count, j.tz, j.local_date
  from moments m
  join jars j on j.id = m.jar_id
  where m.user_id = p_author
    and m.status = 'live'
    and can_view_moment(uid, m)
  order by m.added_at desc, m.id desc
  limit least(greatest(coalesce(max_count, 240), 0), 240);
end $$;
revoke execute on function public.profile_moments(uuid, int) from public, anon;
grant execute on function public.profile_moments(uuid, int) to authenticated;
comment on function public.profile_moments(uuid, int) is
  'A profile''s Moments tab: the person''s live moments the caller may see (can_view_moment), published jar or not, with their jar''s tz and local_date; newest added first, at most 240 (0188).';
