-- 0189: broadcasts, as a founder, a moderator, a member and anon. Only founders create them; each audience gets the
-- right people; email recipients are handed out until marked; push recipients follow quiet hours, Take a break, the
-- one-day limit and tokens, and a test to yourself goes at once; the tables stay closed to clients; deleting a
-- waitlist email removes it from a broadcast. The local database has real accounts, so checks name test users
-- instead of counting everyone.
begin;
\ir _helpers.psql
select plan(31);

select tests.world();
select tests.create_user('founder', 'moderator');
select tests.create_user('waiter');
select tests.create_user('suspended');
update public.profiles set status = 'waiting' where id = tests.id('waiter');
update public.profiles set status = 'suspended' where id = tests.id('suspended');
update public.notification_prefs set quiet_hours = false
  where user_id in (select id from tests.users);
insert into public.push_tokens (user_id, token, platform) values
  (tests.id('owner'), 'ExponentPushToken[b-owner]', 'ios'),
  (tests.id('reader'), 'ExponentPushToken[b-reader]', 'ios'),
  (tests.id('outsider'), 'ExponentPushToken[b-outsider]', 'android'),
  (tests.id('founder'), 'ExponentPushToken[b-founder]', 'ios'),
  (tests.id('suspended'), 'ExponentPushToken[b-suspended]', 'ios');
insert into public.waitlist (email, user_id, ip_hash) values
  ('only-email@tests.pickld.test', null, repeat('a', 64)),
  ('owner@tests.pickld.test', tests.id('owner'), repeat('b', 64));

create function tests.act_as_founder(p_name text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id(p_name), 'role', 'authenticated', 'aud', 'authenticated',
    'app_metadata', jsonb_build_object('provider', 'email', 'role', 'moderator', 'founder', true))::text, true);
end $$;
create table tests.b (k text primary key, id uuid, total int);
grant all on tests.b to authenticated, service_role;
create function tests.make(p_k text, p_channel text, p_audience text, p_subject text, p_body text)
returns void language plpgsql as $$
declare r jsonb;
begin
  perform tests.act_as_founder('founder');
  r := public.broadcast_create(p_channel, p_audience, p_subject, p_body);
  insert into tests.b values (p_k, (r ->> 'id')::uuid, (r ->> 'total')::int);
  perform tests.reset_role();
end $$;
create function tests.bid(p_k text) returns uuid language sql as $$ select id from tests.b where k = p_k $$;
create function tests.gets(p_k text, p_user text) returns boolean language sql as $$
  select exists (select 1 from public.broadcast_recipients where broadcast_id = tests.bid(p_k) and user_id = tests.id(p_user))
$$;
create function tests.result(p_k text, p_user text) returns text language sql as $$
  select coalesce(result, 'pending') from public.broadcast_recipients
  where broadcast_id = tests.bid(p_k) and user_id = tests.id(p_user)
$$;

-- ---------------------------------------------------------------- who may send
select tests.act_as('moderator');
select throws_ok($$ select public.broadcast_create('email', 'me', 'Hi', 'Hello') $$, '42501', 'founders only',
                 'a moderator who is not a founder cannot send');
select tests.act_as('owner');
select throws_ok($$ select public.broadcast_create('push', 'me', 'Hi', 'Hello') $$, '42501', 'founders only',
                 'a member cannot send');
select throws_ok($$ select public.broadcast_email_take(gen_random_uuid(), 10) $$, '42501', 'founders only',
                 'nor read who an email goes to');
select throws_ok($$ select count(*) from public.broadcasts $$, '42501', null, 'the tables are closed to clients');
select tests.act_as_anon();
select throws_ok($$ select public.broadcast_create('push', 'me', 'Hi', 'Hello') $$, '42501', null,
                 'anon cannot call it at all');
select tests.reset_role();

-- ---------------------------------------------------------------- audiences
select tests.make('mail', 'email', 'members', '  Pickld 1.2 is out  ', 'Update the app for the new stickers.');
select ok(tests.gets('mail', 'owner') and tests.gets('mail', 'waiter'), 'email to members reaches active and waiting accounts');
select ok(not tests.gets('mail', 'suspended'), 'but not a suspended one');
select is((select subject from public.broadcasts where id = tests.bid('mail')), 'Pickld 1.2 is out', 'the subject is trimmed');
select is((select data from public.audit_log where action = 'broadcast_create' order by id desc limit 1),
          jsonb_build_object('channel', 'email', 'audience', 'members', 'count', (select total from tests.b where k = 'mail'),
                             'subject', 'Pickld 1.2 is out'),
          'an audit row with the count and subject, no addresses');

select tests.make('wl', 'email', 'waitlist', 'We launched', 'Pickld is in the App Store.');
select ok(exists (select 1 from public.broadcast_recipients where broadcast_id = tests.bid('wl')
                  and waitlist_email = 'only-email@tests.pickld.test'), 'the waitlist audience has the email-only row');
select ok(not exists (select 1 from public.broadcast_recipients where broadcast_id = tests.bid('wl')
                      and waitlist_email = 'owner@tests.pickld.test'), 'but not a waitlist email that became a member');

select tests.make('me', 'email', 'me', 'Test', 'Just me.');
select is((select total from tests.b where k = 'me'), 1, 'a test goes to one person');
select ok(tests.gets('me', 'founder'), 'the founder who sent it');

select tests.act_as_founder('founder');
select throws_ok($$ select public.broadcast_create('push', 'waitlist', 'Hi', 'Hello') $$, '23514', null,
                 'there is no push to the waitlist');
select throws_ok($$ select public.broadcast_create('push', 'me', 'Hi', repeat('x', 181)) $$, '23514', null,
                 'a push body is at most 180 characters');
select throws_ok($$ select public.broadcast_create('email', 'me', '', 'Hello') $$, '23514', null, 'an email needs a subject');
select tests.reset_role();

-- ---------------------------------------------------------------- email: take and mark
select tests.act_as_founder('founder');
select is((select array_agg(email order by email) from public.broadcast_email_take(tests.bid('wl'), 100)
           where email like '%@tests.pickld.test'),
          array['only-email@tests.pickld.test'], 'take hands out the waitlist address');
select ok(exists (select 1 from public.broadcast_email_take(tests.bid('mail'), 100) where email = 'owner@tests.pickld.test')
          or (select total from tests.b where k = 'mail') > 100, 'and a member''s address from their account');
select is(public.broadcast_email_mark(tests.bid('me'), array['FOUNDER@tests.pickld.test']), 0,
          'marking (any letter case) leaves nobody waiting');
select is((select count(*) from public.broadcast_email_take(tests.bid('me'), 100)), 0::bigint, 'and take hands out nobody twice');
select tests.reset_role();
select is(tests.result('me', 'founder'), 'sent', 'the row is sent');

-- ---------------------------------------------------------------- push
select tests.make('push', 'push', 'members', 'Update Pickld', 'A new version is in the store.');
select ok(tests.gets('push', 'owner') and not tests.gets('push', 'waiter') and not tests.gets('push', 'suspended'),
          'push to members reaches active accounts with a phone, no one without');

update public.notification_prefs set quiet_hours = true,
  quiet_start = ((now() - interval '1 hour') at time zone 'Asia/Manila')::time,
  quiet_end = ((now() + interval '1 hour') at time zone 'Asia/Manila')::time
where user_id in (tests.id('reader'), tests.id('founder'));
update public.notification_prefs set break_until = now() + interval '1 day' where user_id = tests.id('outsider');
delete from public.push_tokens where user_id = tests.id('owner');
insert into public.push_tokens (user_id, token, platform) values (tests.id('waiter'), 'ExponentPushToken[b-waiter]', 'ios');
select tests.make('test', 'push', 'me', 'Test push', 'Only me.');

select tests.act_as_service();
create temp table taken as select * from public.broadcast_push_take(500);
select tests.reset_role();
select is(tests.result('push', 'owner'), 'no_token', 'a phone signed out since: no_token');
select is(tests.result('push', 'reader'), 'pending', 'quiet hours hold it');
select is(tests.result('push', 'outsider'), 'on_break', 'Take a break settles it');
select is((select array_to_string(tokens, ',') || ' ' || title from taken where user_id = tests.id('founder')),
          'ExponentPushToken[b-founder] Test push', 'a test to yourself goes in your own quiet hours');

select tests.act_as_service();
select public.broadcast_push_retry(array[tests.bid('test')], array[tests.id('founder')]);
select is((select count(*) from public.broadcast_push_take(500) where user_id = tests.id('founder')), 1::bigint,
          'a retried row goes again, once');
update public.broadcasts set created_at = now() - interval '2 days' where id = tests.bid('push');
select count(*) from public.broadcast_push_take(500);
select tests.reset_role();
select is(tests.result('push', 'reader'), 'stale', 'a day later it is dropped');

-- ---------------------------------------------------------------- console and cascade
select tests.act_as('moderator');
select is((select sent || '/' || total from public.mod_broadcasts(50) where id = tests.bid('me')), '1/1',
          'moderators see progress');
select tests.act_as('owner');
select throws_ok($$ select * from public.mod_broadcasts() $$, '42501', 'moderators only', 'members do not');
select tests.reset_role();
delete from public.waitlist where email = 'only-email@tests.pickld.test';
select ok(not exists (select 1 from public.broadcast_recipients where waitlist_email = 'only-email@tests.pickld.test'),
          'removing a waitlist email removes it from broadcasts');

select * from finish();
rollback;
