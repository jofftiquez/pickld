-- 0194: the calm streak's opt-out, its notes switch and break history. show_streak starts on for adults and off for accounts
-- under 18, and only the owner reads or changes it; break_periods is written only by the Take a break trigger
-- (start, move, end early, start again) and read only by its owner, tried as owner, reader, outsider, blocked
-- user, blocker, moderator and anon.
begin;
\ir _helpers.psql
select plan(29);

select tests.world();

-- A 15-year-old, made the way sign-up makes a profile.
create function pg_temp.make_teen() returns uuid language plpgsql as $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'teen@tests.pickld.test',
          '', now(), '{"provider":"email"}', '{}', now(), now());
  insert into public.profiles (id, username, display_name, birthday, home_tz)
  values (uid, 't_teen', 'Teen', (current_date - interval '15 years')::date, 'Asia/Manila');
  return uid;
end $$;

create function pg_temp.breaks(p_name text) returns int language sql as $$
  select count(*)::int from public.break_periods where user_id = tests.id(p_name)
$$;
-- What someone can see of the owner's break history and opt-out, as "breaks|prefs rows".
create function pg_temp.sees(who text) returns text language plpgsql as $$
declare r text;
begin
  perform tests.act_as(who);
  select format('%s|%s',
                (select count(*) from public.break_periods where user_id = tests.id('owner')),
                (select count(*) from public.notification_prefs where user_id = tests.id('owner')))
  into r;
  perform tests.reset_role();
  return r;
end $$;

-- ---------------------------------------------------------------- defaults
select ok((select show_streak from public.notification_prefs where user_id = tests.id('owner')),
          'an adult starts with the streak on');
create temp table teen as select pg_temp.make_teen() as id;
select ok(not (select show_streak from public.notification_prefs where user_id = (select id from teen)),
          'an account under 18 starts with it off');
select has_table('public', 'break_periods', 'break_periods exists');
select ok(not has_table_privilege('anon', 'public.break_periods', 'select'), 'anon cannot read break history');

-- ---------------------------------------------------------------- the owner's switch
select tests.act_as('owner');
update public.notification_prefs set show_streak = false where user_id = auth.uid();
select tests.reset_role();
select ok(not (select show_streak from public.notification_prefs where user_id = tests.id('owner')),
          'the owner turns their streak off');

select tests.act_as('reader');
update public.notification_prefs set show_streak = true where user_id = tests.id('owner');
select tests.reset_role();
select ok(not (select show_streak from public.notification_prefs where user_id = tests.id('owner')),
          'a reader cannot turn it back on');

select tests.act_as('outsider');
update public.notification_prefs set show_streak = true where user_id = tests.id('owner');
select tests.reset_role();
select ok(not (select show_streak from public.notification_prefs where user_id = tests.id('owner')),
          'an outsider cannot either');

select tests.act_as('blocked');
update public.notification_prefs set show_streak = true where user_id = tests.id('owner');
select tests.reset_role();
select ok(not (select show_streak from public.notification_prefs where user_id = tests.id('owner')),
          'nor can someone the owner blocked');

-- ---------------------------------------------------------------- streak notes
select ok(not (select streak_notes from public.notification_prefs where user_id = tests.id('owner')),
          'streak notes start off');
select tests.act_as('outsider');
update public.notification_prefs set streak_notes = true where user_id = tests.id('owner');
select tests.reset_role();
select ok(not (select streak_notes from public.notification_prefs where user_id = tests.id('owner')),
          'nobody else can turn them on');
select tests.act_as('owner');
update public.notification_prefs set streak_notes = true where user_id = auth.uid();
select tests.reset_role();
select ok((select streak_notes from public.notification_prefs where user_id = tests.id('owner')),
          'the owner turns them on');

-- ---------------------------------------------------------------- break history follows Take a break
select tests.act_as('owner');
update public.notification_prefs set break_until = now() + interval '3 days' where user_id = auth.uid();
select tests.reset_role();
select is(pg_temp.breaks('owner'), 1, 'starting a break adds one period');
select is((select ends_at from public.break_periods where user_id = tests.id('owner')), now() + interval '3 days',
          'it ends when the break ends');

select tests.act_as('owner');
update public.notification_prefs set break_until = now() + interval '7 days' where user_id = auth.uid();
select tests.reset_role();
select is(pg_temp.breaks('owner'), 1, 'making the break longer keeps one period');
select is((select ends_at from public.break_periods where user_id = tests.id('owner')), now() + interval '7 days',
          'and moves its end');

select tests.act_as('owner');
update public.notification_prefs set quiet_hours = false where user_id = auth.uid();
select tests.reset_role();
select is(pg_temp.breaks('owner'), 1, 'other changes to the row leave the history alone');

select tests.act_as('owner');
update public.notification_prefs set break_until = null where user_id = auth.uid();
select tests.reset_role();
select is((select ends_at from public.break_periods where user_id = tests.id('owner')), now(),
          'ending a break early ends its period now');

select tests.act_as('owner');
update public.notification_prefs set break_until = now() + interval '1 day' where user_id = auth.uid();
select tests.reset_role();
select is(pg_temp.breaks('owner'), 2, 'a new break adds a new period');

-- ---------------------------------------------------------------- who sees it
select is(pg_temp.sees('owner'), '2|1', 'the owner sees their break history and switch');
select is(pg_temp.sees('reader'), '0|0', 'a reader sees neither');
select is(pg_temp.sees('outsider'), '0|0', 'an outsider sees neither');
select is(pg_temp.sees('blocked'), '0|0', 'a blocked user sees neither');
select is(pg_temp.sees('blocker'), '0|0', 'someone who blocked the owner sees neither');
select is(pg_temp.sees('moderator'), '0|0', 'a moderator sees neither');

select tests.act_as_anon();
select throws_ok($$ select count(*) from public.break_periods $$, '42501', null, 'anon cannot read break history');
select tests.reset_role();

-- ---------------------------------------------------------------- only the trigger writes the history
select tests.act_as('owner');
select throws_ok($$ insert into public.break_periods (user_id, ends_at) values (auth.uid(), now() + interval '1 day') $$,
                 '42501', null, 'the owner cannot add a period by hand');
select throws_ok($$ update public.break_periods set ends_at = now() + interval '30 days' $$,
                 '42501', null, 'nor change one');
select throws_ok($$ delete from public.break_periods $$, '42501', null, 'nor delete one');
select tests.reset_role();

-- ---------------------------------------------------------------- deleting the account takes it all
delete from public.profiles where id = tests.id('owner');
select is(pg_temp.breaks('owner'), 0, 'deleting the profile deletes its break history');

select * from finish();
rollback;
