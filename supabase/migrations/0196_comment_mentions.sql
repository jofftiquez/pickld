-- 0196 — Mentions in comments (Joff, Dec 6): an @username in a comment tells that person, as a caption @mention
-- does (0172). Additive: one function and one notification type; comments_notify (0068) and push_take (0180) are
-- replaced with one more case each. Nothing is dropped or rewritten.
--
--   * Who counts as mentioned, the caption rule (0172 can_tag): the commenter and the person read each other,
--     neither has blocked the other, and the account is active. The person must also be able to read the thread
--     (can_view_comment_thread), so a mention never shows anyone a moment, jar or comment they can't see.
--   * They are told once, when the comment becomes visible (fn:moderate unhides it), as 'comment_mention'. Someone
--     the comment already tells (the owner's 'comment', the parent author's 'reply') isn't told twice, and a
--     person who muted the commenter isn't told (the mute stays private, as with tags).
--   * The push follows notification_prefs.tag (Settings: Tags and mentions) and settles during a break (0180).
--   * The comment text is never changed; the app links every @username in it to that profile, as before.

-- ---------------------------------------------------------------- who may be mentioned
create or replace function public.can_mention_in_comment(p_author uuid, p_mentioned uuid, p_jar uuid, p_moment uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select p_author is not null and p_mentioned is not null and p_author <> p_mentioned
     and not is_blocked_between(p_author, p_mentioned)
     and exists (select 1 from profiles where id = p_mentioned and status = 'active')
     and exists (select 1 from follows where reader_id = p_author and author_id = p_mentioned)
     and exists (select 1 from follows where reader_id = p_mentioned and author_id = p_author)
     and can_view_comment_thread(p_mentioned, p_jar, p_moment)
$$;
revoke execute on function public.can_mention_in_comment(uuid, uuid, uuid, uuid) from public, anon, authenticated;
comment on function public.can_mention_in_comment(uuid, uuid, uuid, uuid) is
  'Whether an @username in p_author''s comment tells p_mentioned: mutual readers, no block, active, and p_mentioned can read the thread (0196).';

-- ---------------------------------------------------------------- the notification
alter table public.notifications drop constraint notifications_type_known;
alter table public.notifications
  add constraint notifications_type_known check (type in (
    'new_reader', 'like', 'comment', 'reply', 'full_jar', 'removed', 'appeal_decided', 'friend_joined', 'admitted',
    'invite_joined', 'tag', 'reader_request', 'reader_approved', 'together_request', 'together_added',
    'comment_mention'
  ));

comment on column public.notification_prefs.tag is
  'Push when someone tags you in a moment (0172) or mentions you in a comment (0196).';

-- As 0068, with the people the comment mentions told too.
create or replace function public.comments_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  jar_owner uuid;
  parent_author uuid;
  mentioned uuid;
begin
  if not (old.is_hidden and not new.is_hidden) or new.deleted_at is not null then return new; end if;
  select user_id into jar_owner from jars where id = new.jar_id;
  if new.parent_id is not null then
    select user_id into parent_author from comments where id = new.parent_id and deleted_at is null;
    perform notify(parent_author, 'reply', new.user_id, new.jar_id, new.moment_id, new.id);
  end if;
  if jar_owner is distinct from parent_author then
    perform notify(jar_owner, 'comment', new.user_id, new.jar_id, new.moment_id, new.id);
  end if;
  for mentioned in select c from caption_mentioned(new.body) c loop
    if mentioned is distinct from jar_owner and mentioned is distinct from parent_author
       and can_mention_in_comment(new.user_id, mentioned, new.jar_id, new.moment_id)
       and not exists (select 1 from mutes where muter_id = mentioned and muted_id = new.user_id) then
      perform notify(mentioned, 'comment_mention', new.user_id, new.jar_id, new.moment_id, new.id);
    end if;
  end loop;
  return new;
end $$;

-- ---------------------------------------------------------------- the push
-- As 0180, with comment_mention following notification_prefs.tag and settling during a break.
create or replace function public.push_take(p_settle interval default interval '60 seconds', p_limit int default 500)
returns table (
  id uuid,
  user_id uuid,
  type text,
  actor_name text,
  jar_id uuid,
  jar_local_date date,
  moment_id uuid,
  comment_id uuid,
  comment_body text,
  tokens text[]
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  -- Too old to push.
  update notifications n set pushed_at = now(), push_result = 'stale'
  where n.pushed_at is null and n.created_at < now() - interval '1 day';

  -- Never pushed.
  update notifications n set pushed_at = now(), push_result = 'in_app_only'
  where n.pushed_at is null and n.type = 'full_jar';

  -- Turned off.
  update notifications n set pushed_at = now(), push_result = 'muted'
  from notification_prefs np
  where n.pushed_at is null and np.user_id = n.user_id
    and not case n.type
      when 'new_reader' then np.new_reader
      when 'reader_request' then np.new_reader
      when 'reader_approved' then np.new_reader
      when 'like' then np."like"
      when 'comment' then np.comment
      when 'reply' then np.reply
      when 'removed' then np.removed
      when 'appeal_decided' then np.appeal_decided
      when 'friend_joined' then np.friend_joined
      when 'invite_joined' then np.friend_joined
      when 'tag' then np.tag
      when 'comment_mention' then np.tag
      when 'together_request' then np.together
      when 'together_added' then np.together
      else true
    end;

  -- On a break: social pushes settle; safety notices (removed, appeal_decided) still go.
  update notifications n set pushed_at = now(), push_result = 'on_break'
  from notification_prefs np
  where n.pushed_at is null and np.user_id = n.user_id and np.break_until > now()
    and n.type in ('new_reader', 'reader_request', 'reader_approved', 'like', 'comment', 'reply', 'friend_joined',
                   'invite_joined', 'tag', 'together_request', 'together_added', 'comment_mention');

  -- Friend joined: one push a day. Anything beyond the first due row, or after one sent in the last day, stops here.
  update notifications n set pushed_at = now(), push_result = 'daily_limit'
  where n.pushed_at is null and n.type = 'friend_joined'
    and (exists (select 1 from notifications s
                 where s.user_id = n.user_id and s.type = 'friend_joined' and s.push_result = 'sent'
                   and s.pushed_at > now() - interval '1 day')
         or exists (select 1 from notifications e
                    where e.user_id = n.user_id and e.type = 'friend_joined' and e.pushed_at is null
                      and (e.created_at, e.id) < (n.created_at, n.id)));

  -- Nowhere to send.
  update notifications n set pushed_at = now(), push_result = 'no_token'
  where n.pushed_at is null and n.created_at <= now() - p_settle
    and not exists (select 1 from push_tokens t where t.user_id = n.user_id);

  -- Claim what is due and outside quiet hours. SKIP LOCKED: two overlapping runs never send a row twice.
  return query
  with due as (
    select n.id from notifications n
    where n.pushed_at is null and n.created_at <= now() - p_settle and not in_quiet_hours(n.user_id, now())
    order by n.created_at
    limit greatest(coalesce(p_limit, 500), 1)
    for update skip locked
  ),
  claimed as (
    update notifications n set pushed_at = now(), push_result = 'sent'
    from due where n.id = due.id
    returning n.*
  )
  select c.id, c.user_id, c.type, a.display_name, c.jar_id, j.local_date, c.moment_id, c.comment_id,
         left(cm.body, 120),
         array(select t.token from push_tokens t where t.user_id = c.user_id order by t.updated_at desc)
  from claimed c
  left join profiles a on a.id = c.actor_id
  left join jars j on j.id = c.jar_id
  left join comments cm on cm.id = c.comment_id and not cm.is_hidden and cm.deleted_at is null
  order by c.user_id, c.created_at;
end $$;
revoke execute on function public.push_take(interval, int) from public, anon, authenticated;
grant execute on function public.push_take(interval, int) to service_role;
