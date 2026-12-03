-- 0193 — Welcome emails: a few getting-started tips in a new member's first week, then a short story of Pickld over
-- the next three weeks. Additive: three tables, five columns and new functions; nothing is dropped, renamed or
-- rewritten.
--
-- The series (step, when, in the member's home_tz). Day N is N days after the local date they became active:
--   first_jar      1 hour after they became active
--   fresh_jar      day 1 at 10:00    skipped if they already added a moment today, or have on 3 different days
--   publish        day 3 at 10:00    skipped if they have no moments yet, or already published a jar
--   people         day 5 at 10:00    skipped if 3 or more people read them
--   first_week     day 7 at 10:00    the last tip: their week in numbers, or "no rush" if they never posted
--   story_start    day 10 at 10:00   Pickld isn't new
--   story_back     day 17 at 10:00   why we set it down and came back
--   story_why      day 24 at 10:00   your people, in order
--   story_mission  day 31 at 10:00   what we hold ourselves to (the last email)
--
-- Every step is also skipped when the member stopped the emails (notification_prefs.welcome_email), is on Take a
-- break (0180), or the day's cap is used up. A step that can't go within 6 hours of its time is dropped, never sent
-- late, so nobody gets "a fresh jar started at midnight" in the evening or a pile after a break.
--
-- Members who become active after app_settings.welcome_emails_from start the series then. Null (the default) keeps
-- it off. Accounts that are waiting, suspended or deleted are not considered at all, so a waiting account starts its
-- series when it is let in.
--
-- Members from before then join too once a founder includes them (app_settings.welcome_existing): a few a day
-- (welcome_existing_per_day), newest account first, so they never crowd out new members or sign-in codes on the
-- email plan. Joining sets their start (welcome_starts); from there the days count as for a new member. A member
-- who already has moments skips first_jar and first_week ('existing'): those talk about a first jar and a first
-- week, which aren't theirs. The rest skip as above, so someone who posts and publishes gets only the story.
--
--   welcome_email_take(limit)        service role (fn:welcome-email): settles skips, claims what is due now
--   welcome_email_release(users, steps)  service role: claims the email service didn't take become due again
--   welcome_email_stop(token)        anyone with the token from an email (pickld.me/email/stop): stops them
--   welcome_emails_set(on)           founders: turns the series on from now, or off
--   welcome_existing_set(on)         founders: includes members from before the start, or stops adding them
--   mod_welcome_emails()             moderators: on or off, the cap and what each step did

alter table public.notification_prefs add column welcome_email boolean not null default true;
comment on column public.notification_prefs.welcome_email is
  'Welcome emails (0193): false once the member stops them from an email. Owner-only like the rest of the row.';
grant update (welcome_email) on public.notification_prefs to authenticated;

alter table public.app_settings add column welcome_emails_from timestamptz;
alter table public.app_settings add column welcome_email_daily_cap int not null default 40
  check (welcome_email_daily_cap between 0 and 10000);
comment on column public.app_settings.welcome_emails_from is
  'Welcome emails (0193) go to members who became active after this. Null: off.';
alter table public.app_settings add column welcome_existing boolean not null default false;
alter table public.app_settings add column welcome_existing_per_day int not null default 5
  check (welcome_existing_per_day between 0 and 1000);
comment on column public.app_settings.welcome_email_daily_cap is
  'Welcome emails (0193) sent per UTC day at most, so sign-in codes keep room on the email plan.';
comment on column public.app_settings.welcome_existing is
  'Welcome emails (0193): whether members from before welcome_emails_from join the series too, a few a day.';
comment on column public.app_settings.welcome_existing_per_day is
  'Welcome emails (0193): how many members from before the start join the series per UTC day, newest first.';

create table public.welcome_emails (
  user_id uuid not null references public.profiles (id) on delete cascade,
  step text not null check (step in ('first_jar', 'fresh_jar', 'publish', 'people', 'first_week',
                                     'story_start', 'story_back', 'story_why', 'story_mission')),
  result text not null check (result in ('sent', 'skipped')),
  reason text check (reason in ('stopped', 'on_break', 'missed', 'cap', 'posted_today', 'settled',
                                'no_moments', 'published', 'has_readers', 'existing')),
  done_at timestamptz not null default now(),
  primary key (user_id, step),
  check ((result = 'skipped') = (reason is not null))
);
comment on table public.welcome_emails is
  'Each welcome email step a member got or skipped, and why (0193). Functions only.';
create index welcome_emails_sent_idx on public.welcome_emails (done_at) where result = 'sent';

create table public.welcome_email_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);
comment on table public.welcome_email_tokens is
  'The secret in each member''s stop link (0193). Made with their first welcome email. Functions only.';

create table public.welcome_starts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  joined_at timestamptz not null default now()
);
comment on table public.welcome_starts is
  'A member from before the welcome emails began, and when they joined the series (0193). started_at is where their
   days count from; joined_at counts the day''s joins. Functions only.';
create index welcome_starts_joined_idx on public.welcome_starts (joined_at);

alter table public.welcome_emails enable row level security;
alter table public.welcome_email_tokens enable row level security;
alter table public.welcome_starts enable row level security;
revoke all on public.welcome_emails, public.welcome_email_tokens, public.welcome_starts from public, anon, authenticated;
grant select, insert, update, delete on public.welcome_emails, public.welcome_email_tokens, public.welcome_starts
  to service_role;

-- When a profile became active: its creation, or being let in from waiting (the admitted notification, 0131) or
-- with an invite code (0132), whichever is latest.
create or replace function public.welcome_active_since(p public.profiles) returns timestamptz
language sql stable security definer set search_path = public as $$
  select greatest(p.created_at,
                  (select max(n.created_at) from notifications n where n.user_id = p.id and n.type = 'admitted'),
                  (select r.redeemed_at from invite_redemptions r where r.invitee_id = p.id))
$$;
revoke execute on function public.welcome_active_since(public.profiles) from public, anon, authenticated;
grant execute on function public.welcome_active_since(public.profiles) to service_role;

-- ---------------------------------------------------------------- fn:welcome-email
create or replace function public.welcome_email_take(p_limit int default 100)
returns table (user_id uuid, step text, email text, name text, token uuid,
               moments int, days int, invites_unlocked boolean, existing boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  room int;
begin
  -- Members from before the start join, newest account first, up to today's number (UTC days). Anyone who
  -- stopped the emails is left out.
  insert into welcome_starts (user_id)
  select p.id
  from app_settings s, profiles p
  join auth.users u on u.id = p.id
  cross join lateral (select welcome_active_since(p) as active_since) a
  left join notification_prefs np on np.user_id = p.id
  where s.id and s.welcome_emails_from is not null and s.welcome_existing
    and p.status = 'active' and coalesce(u.email, '') <> '' and coalesce(np.welcome_email, true)
    and a.active_since < s.welcome_emails_from
    and not exists (select 1 from welcome_starts w where w.user_id = p.id)
  order by a.active_since desc, p.id
  limit greatest((select welcome_existing_per_day from app_settings where id)
                 - (select count(*) from welcome_starts where joined_at >= date_trunc('day', now())), 0)
  on conflict do nothing;

  drop table if exists pg_temp.welcome_due, pg_temp.welcome_facts;
  create temp table welcome_due on commit drop as
  with s as (select welcome_emails_from as since from app_settings where id),
  members as (
    select p.id, p.home_tz as tz, p.display_name, p.reader_count, u.email::text as email,
           coalesce(ws.started_at, a.active_since) as active_since, ws.user_id is not null as existing
    from s, profiles p
    join auth.users u on u.id = p.id
    cross join lateral (select welcome_active_since(p) as active_since) a
    left join welcome_starts ws on ws.user_id = p.id
    where s.since is not null and p.status = 'active' and coalesce(u.email, '') <> ''
      and (a.active_since >= s.since or ws.user_id is not null)
      and coalesce(ws.started_at, a.active_since) > now() - interval '40 days'
  ),
  steps(step, day_no, ord) as (values
    ('first_jar', null::int, 1), ('fresh_jar', 1, 2), ('publish', 3, 3), ('people', 5, 4), ('first_week', 7, 5),
    ('story_start', 10, 6), ('story_back', 17, 7), ('story_why', 24, 8), ('story_mission', 31, 9))
  select m.id as user_id, st.step, st.ord, d.due_at, m.email, m.display_name as name, m.tz, m.reader_count,
         m.existing
  from members m
  cross join steps st
  cross join lateral (select case when st.day_no is null then m.active_since + interval '1 hour'
    else (((m.active_since at time zone m.tz)::date + st.day_no) + time '10:00') at time zone m.tz end as due_at) d
  where d.due_at <= now()
    and not exists (select 1 from welcome_emails w where w.user_id = m.id and w.step = st.step);

  -- What each member has done so far: their moments that weren't removed, the days they were on, and so on.
  create temp table welcome_facts on commit drop as
  select d.user_id,
         count(m.id)::int as moments,
         count(distinct j.local_date)::int as days,
         coalesce(bool_or(j.local_date = (now() at time zone d.tz)::date), false) as today,
         exists (select 1 from jars pj where pj.user_id = d.user_id and pj.published_at is not null) as published,
         coalesce((select h.unlocked_at is not null from invite_holders h where h.user_id = d.user_id), false)
           as unlocked,
         coalesce(np.welcome_email, true) as wanted,
         coalesce(np.break_until > now(), false) as on_break
  from (select distinct user_id, tz from welcome_due) d
  left join moments m on m.user_id = d.user_id and m.status <> 'removed'
  left join jars j on j.id = m.jar_id
  left join notification_prefs np on np.user_id = d.user_id
  group by d.user_id, d.tz, np.welcome_email, np.break_until;

  -- Skips, settled for good. The first reason that applies is the one recorded.
  insert into welcome_emails (user_id, step, result, reason)
  select w.user_id, w.step, 'skipped', r.reason
  from welcome_due w join welcome_facts f on f.user_id = w.user_id
  cross join lateral (select case
    when not f.wanted then 'stopped'
    when f.on_break then 'on_break'
    when w.due_at < now() - interval '6 hours' then 'missed'
    when w.existing and w.step in ('first_jar', 'first_week') and f.moments > 0 then 'existing'
    when w.step = 'fresh_jar' and f.today then 'posted_today'
    when w.step = 'fresh_jar' and f.days >= 3 then 'settled'
    when w.step = 'publish' and f.moments = 0 then 'no_moments'
    when w.step = 'publish' and f.published then 'published'
    when w.step = 'people' and w.reader_count >= 3 then 'has_readers'
  end as reason) r
  where r.reason is not null
  on conflict do nothing;

  -- Claim what is left, oldest first, within today's cap (UTC days, like the email plan's). The primary key keeps
  -- an overlapping run from claiming the same step twice.
  select greatest((select welcome_email_daily_cap from app_settings where id)
                  - (select count(*) from welcome_emails where result = 'sent' and done_at >= date_trunc('day', now())),
                  0)::int
    into room;

  return query
  with due as (
    select w.* from welcome_due w
    where not exists (select 1 from welcome_emails e where e.user_id = w.user_id and e.step = w.step)
    order by w.due_at, w.ord
    limit least(greatest(coalesce(p_limit, 100), 1), 100, room)
  ),
  claimed as (
    insert into welcome_emails (user_id, step, result)
    select due.user_id, due.step, 'sent' from due
    on conflict do nothing
    returning welcome_emails.user_id, welcome_emails.step
  ),
  tokens as (
    insert into welcome_email_tokens (user_id)
    select distinct c.user_id from claimed c
    on conflict (user_id) do update set token = welcome_email_tokens.token
    returning welcome_email_tokens.user_id, welcome_email_tokens.token
  )
  select c.user_id, c.step, w.email, w.name, t.token, f.moments, f.days, f.unlocked, w.existing
  from claimed c
  join welcome_due w on w.user_id = c.user_id and w.step = c.step
  join welcome_facts f on f.user_id = c.user_id
  join tokens t on t.user_id = c.user_id
  order by w.due_at, w.ord;

  -- Whatever is due beyond the cap is dropped, not sent tomorrow.
  if room < least(greatest(coalesce(p_limit, 100), 1), 100) then
    insert into welcome_emails (user_id, step, result, reason)
    select w.user_id, w.step, 'skipped', 'cap' from welcome_due w
    on conflict do nothing;
  end if;
end $$;
comment on function public.welcome_email_take(int) is
  'fn:welcome-email (0193): settles skipped steps and claims up to 100 welcome emails due now, within the day''s cap.';
revoke execute on function public.welcome_email_take(int) from public, anon, authenticated;
grant execute on function public.welcome_email_take(int) to service_role;

-- The email service refused a batch: those steps become due again (they still drop 6 hours after their time).
create or replace function public.welcome_email_release(p_users uuid[], p_steps text[]) returns void
language sql security definer set search_path = public as $$
  delete from welcome_emails w
  using unnest(p_users, p_steps) as x(uid, step)
  where w.user_id = x.uid and w.step = x.step and w.result = 'sent';
$$;
revoke execute on function public.welcome_email_release(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.welcome_email_release(uuid[], text[]) to service_role;

-- ---------------------------------------------------------------- the stop link
-- pickld.me/email/stop calls this with the token from an email. True when the token belongs to someone.
create or replace function public.welcome_email_stop(p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
begin
  select user_id into uid from welcome_email_tokens where token = p_token;
  if uid is null then
    return false;
  end if;
  update notification_prefs set welcome_email = false where user_id = uid;
  return true;
end $$;
comment on function public.welcome_email_stop(uuid) is
  'Stops a member''s welcome emails (0193), for the secret token in their stop link. Anyone may call it.';
revoke execute on function public.welcome_email_stop(uuid) from public;
grant execute on function public.welcome_email_stop(uuid) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- the console
create or replace function public.welcome_emails_set(p_on boolean) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  actor uuid := invite_founder();
  since timestamptz;
begin
  update app_settings set welcome_emails_from = case when p_on then coalesce(welcome_emails_from, now()) end,
                          updated_at = now()
  where id
  returning welcome_emails_from into since;
  insert into audit_log (actor_id, action, data)
  values (actor, case when p_on then 'welcome_emails_on' else 'welcome_emails_off' end, '{}'::jsonb);
  return since;
end $$;
comment on function public.welcome_emails_set(boolean) is
  'Founders: turns welcome emails on for members who become active from now (kept if already on), or off (0193).';
revoke execute on function public.welcome_emails_set(boolean) from public, anon;
grant execute on function public.welcome_emails_set(boolean) to authenticated;

create or replace function public.welcome_existing_set(p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  actor uuid := invite_founder();
begin
  update app_settings set welcome_existing = p_on, updated_at = now() where id;
  insert into audit_log (actor_id, action, data)
  values (actor, case when p_on then 'welcome_existing_on' else 'welcome_existing_off' end, '{}'::jsonb);
  return p_on;
end $$;
comment on function public.welcome_existing_set(boolean) is
  'Founders: whether members from before the start join the welcome emails, a few a day (0193). Off stops adding them.';
revoke execute on function public.welcome_existing_set(boolean) from public, anon;
grant execute on function public.welcome_existing_set(boolean) to authenticated;

create or replace function public.mod_welcome_emails() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform mod_require_moderator();
  return jsonb_build_object(
    'from', (select welcome_emails_from from app_settings where id),
    'cap', (select welcome_email_daily_cap from app_settings where id),
    'sent_today', (select count(*) from welcome_emails where result = 'sent' and done_at >= date_trunc('day', now())),
    'existing', (select welcome_existing from app_settings where id),
    'existing_per_day', (select welcome_existing_per_day from app_settings where id),
    'existing_started', (select count(*) from welcome_starts),
    -- Members from before the start who haven't joined yet and haven't stopped the emails.
    'existing_waiting', (select count(*) from app_settings s, profiles p
                         join auth.users u on u.id = p.id
                         left join notification_prefs np on np.user_id = p.id
                         where s.id and p.status = 'active' and coalesce(u.email, '') <> ''
                           and coalesce(np.welcome_email, true)
                           and welcome_active_since(p) < coalesce(s.welcome_emails_from, now())
                           and not exists (select 1 from welcome_starts w where w.user_id = p.id)),
    'steps', coalesce((select jsonb_object_agg(step, jsonb_build_object('sent', sent, 'skipped', skipped))
                       from (select step, count(*) filter (where result = 'sent') as sent,
                                    count(*) filter (where result = 'skipped') as skipped
                             from welcome_emails group by step) x), '{}'::jsonb)
  );
end $$;
comment on function public.mod_welcome_emails() is
  'Moderators: whether welcome emails are on, the daily cap, and how many of each step went or were skipped (0193).';
revoke execute on function public.mod_welcome_emails() from public, anon;
grant execute on function public.mod_welcome_emails() to authenticated;
