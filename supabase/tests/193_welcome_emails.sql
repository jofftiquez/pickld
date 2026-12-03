-- 0193: welcome emails. Off until a founder turns them on; each step is claimed once when it is due, or skipped
-- for the right reason (stopped, on a break, missed by 6 hours, posted today, settled in, no moments, already
-- published, already read by 3); waiting accounts and members from before the start are left alone; a released
-- claim comes back; the daily cap drops the rest; the stop link works for its token only; clients can't read the
-- tables. The local database has real accounts, so their steps are marked done first and checks name test users.
begin;
\ir _helpers.psql
select plan(55);

select tests.world();
select tests.create_user('founder', 'moderator');

-- Keep real accounts out of the way: every step already settled for them (rolled back with the test).
insert into public.welcome_emails (user_id, step, result, reason)
select p.id, s.step, 'skipped', 'stopped'
from public.profiles p
cross join unnest(array['first_jar', 'fresh_jar', 'publish', 'people', 'first_week', 'story_start', 'story_back',
                        'story_why', 'story_mission']) as s(step)
where p.id not in (select id from tests.users);
insert into public.welcome_starts (user_id, started_at, joined_at)
select p.id, now() - interval '100 days', now() - interval '100 days' from public.profiles p where p.id not in (select id from tests.users);
update public.app_settings set welcome_emails_from = null, welcome_email_daily_cap = 1000, welcome_existing = false,
  welcome_existing_per_day = 3;

-- An IANA Etc/GMT zone where the local time an hour ago was 10:xx, so a step "on day N at 10:00" is due now and
-- an hour or two old, whatever time the test runs.
create function tests.ten_zone() returns text language sql stable as $$
  with h as (select (10 - extract(hour from (now() - interval '1 hour') at time zone 'UTC')::int + 48) % 24 as raw),
       k as (select case when raw > 12 then raw - 24 else raw end as k from h)
  select case when k > 0 then 'Etc/GMT-' || k when k < 0 then 'Etc/GMT+' || -k else 'Etc/GMT' end from k
$$;

-- A member whose day N 10:00 step is due now: active at 09:00 local, N local days ago, in the ten zone.
create function tests.member_on_day(p_name text, p_day int) returns uuid language plpgsql as $$
declare
  z text := tests.ten_zone();
  uid uuid := tests.create_user(p_name, null, z);
begin
  update public.profiles
  set created_at = ((((now() - interval '1 hour') at time zone z)::date - p_day) + time '09:00') at time zone z
  where id = uid;
  return uid;
end $$;

create function tests.step(p_name text, p_step text) returns text language sql stable as $$
  select coalesce((select coalesce(reason, result) from public.welcome_emails
                   where user_id = tests.id(p_name) and step = p_step), 'none')
$$;

create table tests.took (user_id uuid, step text, email text, name text, token uuid, moments int, days int,
                         invites_unlocked boolean, existing boolean);
grant all on tests.took to service_role;
create function tests.take() returns int language plpgsql as $$
declare n int;
begin
  perform tests.act_as_service();
  insert into tests.took select * from public.welcome_email_take(100);
  get diagnostics n = row_count;
  perform tests.reset_role();
  return n;
end $$;
create function tests.took(p_name text, p_step text) returns boolean language sql stable as $$
  select exists (select 1 from tests.took where user_id = tests.id(p_name) and step = p_step)
$$;

-- The cast. "Joined" means became active.
select tests.create_user('fresh');                       -- joined 2 hours ago: first_jar is due
select tests.create_user('stopper');                     -- the same, but stopped the emails
select tests.create_user('breaker');                     -- the same, but on Take a break
select tests.create_user('late');                        -- joined 8 hours ago: first_jar is 7 hours old
select tests.create_user('waiter');                      -- the same as fresh, but still waiting for a code
select tests.create_user('before');                      -- joined before the emails were turned on
select tests.create_user('vet_new');                     -- also before, 41 days ago, no moments
select tests.create_user('vet_poster');                  -- before, 50 days ago, posted on 3 days and published
select tests.create_user('vet_old');                     -- before, 60 days ago
select tests.create_user('vet_stopped');                 -- before, 42 days ago, stopped the emails
update public.profiles set created_at = now() - interval '2 hours'
  where id in (tests.id('fresh'), tests.id('stopper'), tests.id('breaker'), tests.id('waiter'));
update public.profiles set created_at = now() - interval '8 hours' where id = tests.id('late');
update public.profiles set created_at = now() - interval '45 days' where id = tests.id('before');
update public.profiles set created_at = now() - interval '41 days' where id = tests.id('vet_new');
update public.profiles set created_at = now() - interval '50 days' where id = tests.id('vet_poster');
update public.profiles set created_at = now() - interval '60 days' where id = tests.id('vet_old');
update public.profiles set created_at = now() - interval '42 days' where id = tests.id('vet_stopped');
update public.notification_prefs set welcome_email = false where user_id = tests.id('vet_stopped');
select tests.make_moment(tests.make_jar('vet_poster', published => true, p_days_ago => d), 'selfie', 'live')
  from generate_series(1, 3) d;
update public.profiles set status = 'waiting' where id = tests.id('waiter');
update public.notification_prefs set welcome_email = false where user_id = tests.id('stopper');
update public.notification_prefs set break_until = now() + interval '2 days' where user_id = tests.id('breaker');

select tests.member_on_day('nudge', 1);                  -- fresh_jar due, nothing posted
select tests.member_on_day('poster', 1);                 -- fresh_jar due, posted today
select tests.make_moment(tests.make_jar('poster', p_tz => tests.ten_zone()), 'morning', 'live');
select tests.member_on_day('settled', 1);                -- fresh_jar due, posted on 3 earlier days
select tests.make_moment(tests.make_jar('settled', p_days_ago => d, p_tz => tests.ten_zone()), 'evening', 'live')
  from generate_series(1, 3) d;
select tests.member_on_day('publisher', 3);              -- publish due, already published
select tests.make_moment(tests.make_jar('publisher', published => true, p_days_ago => 1, p_tz => tests.ten_zone()),
                         'selfie', 'live');
select tests.member_on_day('unpublished', 3);            -- publish due, has a moment, never published
select tests.make_moment(tests.make_jar('unpublished', p_days_ago => 1, p_tz => tests.ten_zone()), 'ootd', 'checking');
select tests.member_on_day('quiet', 3);                  -- publish due, no moments
select tests.member_on_day('popular', 5);                -- people due, 3 readers
update public.profiles set reader_count = 3 where id = tests.id('popular');
select tests.member_on_day('week', 7);                   -- first_week due: 2 moments on 2 days, 1 removed
select tests.make_moment(tests.make_jar('week', p_days_ago => d, p_tz => tests.ten_zone()), 'whereami', 'live')
  from generate_series(1, 2) d;
select tests.make_moment(tests.make_jar('week', p_days_ago => 3, p_tz => tests.ten_zone()), 'ootd', 'removed');
select tests.member_on_day('storied', 31);               -- story_mission due

-- ---------------------------------------------------------------- off until a founder turns it on
select is(tests.take(), 0, 'off by default: nothing is taken');
select is(tests.step('fresh', 'first_jar'), 'none', 'and nothing is settled while off');

select tests.act_as('moderator');
select throws_ok($$ select public.welcome_emails_set(true) $$, '42501', 'founders only',
                 'a moderator who is not a founder cannot turn it on');
select tests.act_as('owner');
select throws_ok($$ select public.welcome_emails_set(true) $$, '42501', 'founders only', 'nor can a member');
select set_config('role', 'authenticated', true), set_config('request.jwt.claims', jsonb_build_object(
  'sub', tests.id('founder'), 'role', 'authenticated', 'aud', 'authenticated',
  'app_metadata', jsonb_build_object('provider', 'email', 'role', 'moderator', 'founder', true))::text, true);
select is(public.welcome_emails_set(true), now(), 'a founder turns it on from now');
select tests.reset_role();
select ok(exists (select 1 from public.audit_log where action = 'welcome_emails_on' and actor_id = tests.id('founder')),
          'turning it on is audited');
select is(tests.take(), 0, 'nobody who joined before now is emailed');

-- The cast joined in the last 31 days; "before" joined 45 days ago.
update public.app_settings set welcome_emails_from = now() - interval '40 days';
select ok(tests.take() >= 5, 'with an earlier start, due steps are taken');

-- ---------------------------------------------------------------- what went and what was skipped
select ok(tests.took('fresh', 'first_jar'), 'first_jar goes an hour after joining');
select is((select row(moments, days, invites_unlocked)::text from tests.took where user_id = tests.id('fresh')),
          '(0,0,f)', 'with what they have done so far');
select is((select email from tests.took where user_id = tests.id('fresh')), 'fresh@tests.pickld.test',
          'to their sign-in email');
select is(tests.step('fresh', 'fresh_jar'), 'none', 'fresh_jar is not due yet');
select is(tests.step('stopper', 'first_jar'), 'stopped', 'someone who stopped them is skipped');
select is(tests.step('breaker', 'first_jar'), 'on_break', 'someone on a break is skipped');
select is(tests.step('late', 'first_jar'), 'missed', 'a step more than 6 hours old is dropped');
select is(tests.step('waiter', 'first_jar'), 'none', 'a waiting account is left for when it is let in');
select is(tests.step('before', 'first_jar'), 'none', 'someone who joined before the start is left alone');

select ok(tests.took('nudge', 'fresh_jar'), 'fresh_jar goes to someone who has not posted today');
select is(tests.step('nudge', 'first_jar'), 'missed', 'their day-old first_jar is dropped, not sent late');
select is(tests.step('poster', 'fresh_jar'), 'posted_today', 'skipped when they already posted today');
select is(tests.step('settled', 'fresh_jar'), 'settled', 'skipped once they have posted on 3 days');
select is(tests.step('publisher', 'publish'), 'published', 'publish is skipped for someone who published');
select ok(tests.took('unpublished', 'publish'), 'and goes to someone with a moment who never published');
select is(tests.step('quiet', 'publish'), 'no_moments', 'and is skipped for someone with no moments');
select is(tests.step('popular', 'people'), 'has_readers', 'people is skipped once 3 people read them');
select is((select row(moments, days)::text from tests.took where user_id = tests.id('week') and step = 'first_week'),
          '(2,2)', 'first_week counts moments and days, leaving out removed ones');
select ok(tests.took('storied', 'story_mission'), 'the last story email goes on day 31');

-- ---------------------------------------------------------------- once only, release
delete from tests.took;
select is(tests.take(), 0, 'a second run takes nothing again');
select public.welcome_email_release(array[tests.id('nudge')], array['fresh_jar']);
select is(tests.take(), 1, 'a released step is taken again');

-- ---------------------------------------------------------------- members from before the start
create function tests.started(p_name text) returns boolean language sql stable as $$
  select exists (select 1 from public.welcome_starts where user_id = tests.id(p_name))
$$;
select ok(not tests.started('before'), 'members from before the start are left out until a founder includes them');
select tests.act_as('moderator');
select throws_ok($$ select public.welcome_existing_set(true) $$, '42501', 'founders only',
                 'a moderator who is not a founder cannot include them');
select set_config('role', 'authenticated', true), set_config('request.jwt.claims', jsonb_build_object(
  'sub', tests.id('founder'), 'role', 'authenticated', 'aud', 'authenticated',
  'app_metadata', jsonb_build_object('provider', 'email', 'role', 'moderator', 'founder', true))::text, true);
select is(public.welcome_existing_set(true), true, 'a founder includes them');
select tests.reset_role();
delete from tests.took;
select is(tests.take(), 0, 'joining sends nothing at once: first_jar is an hour later');
select is((select array_agg(n order by n) from tests.users u join public.welcome_starts w on w.user_id = u.id
           cross join lateral (select u.name as n) x), array['before', 'vet_new', 'vet_poster'],
          'three join today, newest account first, leaving out anyone who stopped the emails');
select ok(not tests.started('vet_old'), 'the oldest waits for another day');
select is(tests.take(), 0, 'a second run the same day adds no one');
select ok(not tests.started('vet_old'), 'still waiting');

update public.welcome_starts set started_at = now() - interval '2 hours'
  where user_id in (tests.id('before'), tests.id('vet_new'), tests.id('vet_poster'));
select is(tests.take(), 2, 'an hour after joining, first_jar is due');
select is((select existing from tests.took where user_id = tests.id('vet_new') and step = 'first_jar'), true,
          'marked as an existing member, for the footer');
select ok(tests.took('before', 'first_jar'), 'to each one without moments');
select is(tests.step('vet_poster', 'first_jar'), 'existing', 'but not to someone who already has moments');

-- Day 7 for vet_poster: the first-week recap isn't theirs either. In the ten zone, so day 7's 10:00 has just passed
-- whatever the time of day (in Manila it was more than 6 hours ago for most of the day, making the step 'missed').
update public.profiles set home_tz = tests.ten_zone() where id = tests.id('vet_poster');
update public.welcome_starts set started_at = now() - interval '7 days' where user_id = tests.id('vet_poster');
select tests.take();
select is(tests.step('vet_poster', 'first_week'), 'existing', 'nor is the first-week recap');
select is(tests.step('vet_poster', 'publish'), 'missed', 'steps from before their start date drop');
select ok(not tests.started('vet_old'), 'nobody else joined today');

select set_config('role', 'authenticated', true), set_config('request.jwt.claims', jsonb_build_object(
  'sub', tests.id('founder'), 'role', 'authenticated', 'aud', 'authenticated',
  'app_metadata', jsonb_build_object('provider', 'email', 'role', 'moderator', 'founder', true))::text, true);
select public.welcome_existing_set(false);
select tests.reset_role();
delete from public.welcome_starts where user_id = tests.id('before');
select tests.take();
select ok(not tests.started('vet_old') and not tests.started('before'), 'turned off, nobody joins');
select ok(exists (select 1 from public.audit_log where action = 'welcome_existing_on' and actor_id = tests.id('founder'))
          and exists (select 1 from public.audit_log where action = 'welcome_existing_off'), 'both are audited');

-- ---------------------------------------------------------------- cap

select tests.create_user('capped');
update public.profiles set created_at = now() - interval '2 hours' where id = tests.id('capped');
update public.app_settings set welcome_email_daily_cap = (select count(*) from public.welcome_emails
  where result = 'sent' and done_at >= date_trunc('day', now()));
select is(tests.take(), 0, 'nothing goes once the day''s cap is used');
select is(tests.step('capped', 'first_jar'), 'cap', 'and what was due is dropped');

-- ---------------------------------------------------------------- the stop link and access
create table tests.tok as select token from public.welcome_email_tokens where user_id = tests.id('fresh');
grant select on tests.tok to anon;
select tests.act_as_anon();
select is(public.welcome_email_stop((select token from tests.tok)), true, 'the stop link works signed out');
select is(public.welcome_email_stop(gen_random_uuid()), false, 'a made-up token does nothing');
select tests.reset_role();
select is((select welcome_email from public.notification_prefs where user_id = tests.id('fresh')), false,
          'and stops their emails');

select tests.act_as('owner');
select throws_ok($$ select count(*) from public.welcome_emails $$, '42501', null, 'the tables are closed to clients');
select throws_ok($$ select * from public.welcome_email_take(1) $$, '42501', null, 'and members cannot take emails');
select tests.act_as('moderator');
select is((public.mod_welcome_emails() -> 'steps' -> 'first_jar' ->> 'sent')::int >= 1, true,
          'moderators see what each step did');
select ok((public.mod_welcome_emails() ->> 'existing_waiting')::int >= 2, 'and how many earlier members still wait');

select * from finish();
rollback;
