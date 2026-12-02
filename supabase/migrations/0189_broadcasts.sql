-- 0189 — Broadcasts from the console: founders email members, the waitlist or themselves, and push a short notice
-- (such as "update the app") to members or themselves. Additive: two tables and new functions; nothing is
-- dropped, renamed or rewritten.
--
--   broadcast_create(channel, audience, subject, body)  founders: saves the message, snapshots who gets it and
--                                                       writes a broadcast_create audit row (counts, no emails)
--   broadcast_email_take(id, limit)                     founders: the next recipients fn:broadcast hasn't emailed
--   broadcast_email_mark(id, emails)                    founders: records those emails as sent; returns how many
--                                                       are still waiting
--   broadcast_push_take(limit)                          service role (fn:send-push): pushes due now
--   broadcast_push_retry(broadcasts, users)             service role: rows Expo couldn't take go back
--   mod_broadcasts(limit)                               moderators: recent broadcasts and their progress
--   mod_broadcast_audiences()                           moderators: how many people each audience reaches
--
-- Audiences: members (accounts with a profile that is active or waiting), waitlist (emails on the waitlist with no
-- profile; email only) and me (the founder sending it, for a test). A member's email address is read from
-- auth.users when it goes out, never copied; a waitlist recipient points at its waitlist row. Both cascade, so
-- deleting an account or removing a waitlist email also removes them here.
--
-- Pushes go through fn:send-push's minute job, not the notifications table, so the app's Notifications screen
-- (which knows only its own types) is unchanged. They follow the same calm rules as social pushes: they wait out
-- the person's quiet hours, settle as on_break during Take a break, and are dropped after a day. A test push to
-- yourself goes at once.

create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('email', 'push')),
  audience text not null check (audience in ('members', 'waitlist', 'me')),
  subject text not null,
  body text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (channel = 'email' or audience <> 'waitlist'),
  check (case channel
    when 'email' then char_length(subject) between 1 and 150 and char_length(body) between 1 and 10000
    else char_length(subject) between 1 and 60 and char_length(body) between 1 and 180
  end)
);
comment on table public.broadcasts is
  'Messages founders send from the console (0189): email through fn:broadcast, push through fn:send-push.';

create table public.broadcast_recipients (
  id bigint generated always as identity primary key,
  broadcast_id uuid not null references public.broadcasts (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  waitlist_email citext references public.waitlist (email) on delete cascade,
  done_at timestamptz,
  result text check (result in ('sent', 'no_token', 'on_break', 'stale')),
  check ((user_id is null) <> (waitlist_email is null)),
  unique (broadcast_id, user_id),
  unique (broadcast_id, waitlist_email)
);
comment on table public.broadcast_recipients is
  'Who a broadcast goes to and whether it went (0189). A member by profile, a waitlist email by its row.';
create index broadcast_recipients_due_idx on public.broadcast_recipients (broadcast_id, id) where done_at is null;

alter table public.broadcasts enable row level security;
alter table public.broadcast_recipients enable row level security;
revoke all on public.broadcasts, public.broadcast_recipients from public, anon, authenticated;
grant select, insert, update, delete on public.broadcasts, public.broadcast_recipients to service_role;

-- ---------------------------------------------------------------- founders: create and send email
create or replace function public.broadcast_create(p_channel text, p_audience text, p_subject text, p_body text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  actor uuid := invite_founder();
  bid uuid;
  n int;
begin
  insert into broadcasts (channel, audience, subject, body, created_by)
  values (p_channel, p_audience, btrim(p_subject), btrim(p_body), actor)
  returning id into bid;

  if p_audience = 'me' then
    insert into broadcast_recipients (broadcast_id, user_id) values (bid, actor);
  elsif p_audience = 'members' and p_channel = 'email' then
    insert into broadcast_recipients (broadcast_id, user_id)
    select bid, p.id from profiles p join auth.users u on u.id = p.id
    where p.status in ('active', 'waiting') and coalesce(u.email, '') <> '';
  elsif p_audience = 'members' then
    insert into broadcast_recipients (broadcast_id, user_id)
    select bid, p.id from profiles p
    where p.status in ('active', 'waiting') and exists (select 1 from push_tokens t where t.user_id = p.id);
  else
    insert into broadcast_recipients (broadcast_id, waitlist_email)
    select bid, w.email from waitlist w
    where not exists (select 1 from profiles p where p.id = w.user_id);
  end if;
  get diagnostics n = row_count;

  insert into audit_log (actor_id, action, data)
  values (actor, 'broadcast_create', jsonb_build_object('channel', p_channel, 'audience', p_audience,
          'count', n, 'subject', btrim(p_subject)));
  return jsonb_build_object('id', bid, 'total', n);
end $$;
comment on function public.broadcast_create(text, text, text, text) is
  'Founders: saves a broadcast and who it goes to (0189). Returns { id, total }.';
revoke execute on function public.broadcast_create(text, text, text, text) from public, anon;
grant execute on function public.broadcast_create(text, text, text, text) to authenticated;

-- The next people an email broadcast hasn't reached, oldest recipient first, with the message itself.
create or replace function public.broadcast_email_take(p_id uuid, p_limit int default 100)
returns table (email text, subject text, body text, audience text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform invite_founder();
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'take 1 to 100 at a time' using errcode = '22023';
  end if;
  return query
    select coalesce(r.waitlist_email::text, u.email::text), b.subject, b.body, b.audience
    from broadcasts b
    join broadcast_recipients r on r.broadcast_id = b.id
    left join auth.users u on u.id = r.user_id
    where b.id = p_id and b.channel = 'email' and r.done_at is null
      and coalesce(r.waitlist_email::text, u.email::text, '') <> ''
    order by r.id
    limit p_limit;
end $$;
revoke execute on function public.broadcast_email_take(uuid, int) from public, anon;
grant execute on function public.broadcast_email_take(uuid, int) to authenticated;

-- After fn:broadcast's batch went out. Returns how many recipients of this broadcast are still waiting.
create or replace function public.broadcast_email_mark(p_id uuid, p_emails text[]) returns int
language plpgsql security definer set search_path = public as $$
declare
  left_over int;
begin
  perform invite_founder();
  if p_emails is null or cardinality(p_emails) > 100 then
    raise exception 'mark 0 to 100 emails at a time' using errcode = '22023';
  end if;
  update broadcast_recipients r set done_at = now(), result = 'sent'
  where r.broadcast_id = p_id and r.done_at is null
    and (r.waitlist_email = any(p_emails::citext[])
         or exists (select 1 from auth.users u where u.id = r.user_id and u.email::citext = any(p_emails::citext[])));
  select count(*) into left_over from broadcast_recipients where broadcast_id = p_id and done_at is null;
  return left_over;
end $$;
revoke execute on function public.broadcast_email_mark(uuid, text[]) from public, anon;
grant execute on function public.broadcast_email_mark(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------- fn:send-push: push broadcasts
create or replace function public.broadcast_push_take(p_limit int default 500)
returns table (broadcast_id uuid, user_id uuid, title text, body text, tokens text[])
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  -- Too old to push.
  update broadcast_recipients r set done_at = now(), result = 'stale'
  from broadcasts b
  where b.id = r.broadcast_id and b.channel = 'push' and r.done_at is null and b.created_at < now() - interval '1 day';

  -- Nowhere to send.
  update broadcast_recipients r set done_at = now(), result = 'no_token'
  from broadcasts b
  where b.id = r.broadcast_id and b.channel = 'push' and r.done_at is null
    and not exists (select 1 from push_tokens t where t.user_id = r.user_id);

  -- On a break (0180): settled, never pushed later. A test to yourself still goes.
  update broadcast_recipients r set done_at = now(), result = 'on_break'
  from broadcasts b, notification_prefs np
  where b.id = r.broadcast_id and b.channel = 'push' and b.audience <> 'me' and r.done_at is null
    and np.user_id = r.user_id and np.break_until > now();

  -- Claim what is due and outside quiet hours (a test to yourself ignores them). SKIP LOCKED: overlapping runs
  -- never send a row twice.
  return query
  with due as (
    select r.id from broadcast_recipients r join broadcasts b on b.id = r.broadcast_id
    where b.channel = 'push' and r.done_at is null and (b.audience = 'me' or not in_quiet_hours(r.user_id, now()))
    order by r.id
    limit greatest(coalesce(p_limit, 500), 1)
    for update of r skip locked
  ),
  claimed as (
    update broadcast_recipients r set done_at = now(), result = 'sent'
    from due where r.id = due.id
    returning r.broadcast_id, r.user_id
  )
  select c.broadcast_id, c.user_id, b.subject, b.body,
         array(select t.token from push_tokens t where t.user_id = c.user_id order by t.updated_at desc)
  from claimed c join broadcasts b on b.id = c.broadcast_id
  order by c.broadcast_id, c.user_id;
end $$;
revoke execute on function public.broadcast_push_take(int) from public, anon, authenticated;
grant execute on function public.broadcast_push_take(int) to service_role;

create or replace function public.broadcast_push_retry(p_broadcasts uuid[], p_users uuid[]) returns void
language sql security definer set search_path = public as $$
  update broadcast_recipients r set done_at = null, result = null
  from unnest(p_broadcasts, p_users) as x(bid, uid)
  where r.broadcast_id = x.bid and r.user_id = x.uid and r.result = 'sent';
$$;
revoke execute on function public.broadcast_push_retry(uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.broadcast_push_retry(uuid[], uuid[]) to service_role;

-- ---------------------------------------------------------------- the console
create or replace function public.mod_broadcasts(p_limit int default 20)
returns table (id uuid, channel text, audience text, subject text, created_at timestamptz, author text,
               total int, sent int, waiting int, skipped int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform mod_require_moderator();
  return query
    select b.id, b.channel, b.audience, b.subject, b.created_at, p.username::text,
           count(r.id)::int,
           count(r.id) filter (where r.result = 'sent')::int,
           count(r.id) filter (where r.done_at is null)::int,
           count(r.id) filter (where r.result in ('no_token', 'on_break', 'stale'))::int
    from broadcasts b
    left join profiles p on p.id = b.created_by
    left join broadcast_recipients r on r.broadcast_id = b.id
    group by b.id, p.username
    order by b.created_at desc
    limit least(greatest(coalesce(p_limit, 20), 1), 100);
end $$;
revoke execute on function public.mod_broadcasts(int) from public, anon;
grant execute on function public.mod_broadcasts(int) to authenticated;

create or replace function public.mod_broadcast_audiences() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform mod_require_moderator();
  return jsonb_build_object(
    'email_members', (select count(*) from profiles p join auth.users u on u.id = p.id
                      where p.status in ('active', 'waiting') and coalesce(u.email, '') <> ''),
    'email_waitlist', (select count(*) from waitlist w where not exists (select 1 from profiles p where p.id = w.user_id)),
    'push_members', (select count(*) from profiles p
                     where p.status in ('active', 'waiting') and exists (select 1 from push_tokens t where t.user_id = p.id))
  );
end $$;
revoke execute on function public.mod_broadcast_audiences() from public, anon;
grant execute on function public.mod_broadcast_audiences() to authenticated;
