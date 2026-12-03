-- 0188: profile_moments returns a person's live moments the viewer may see, whether or not their jar is published,
-- with the jar's zone and date: the moments the Moments timeline shows. Tried as owner, reader, outsider, blocked
-- user, blocker and anon.
begin;
\ir _helpers.psql
select plan(11);

select tests.world();
create temp table t (k text primary key, id uuid);
grant select on t to authenticated, anon, service_role;
-- Today's jar, not published: its moments are already in readers' timelines (D-48).
insert into t values ('open_jar', tests.make_jar('owner', 'readers', p_tz => 'America/New_York'));
insert into t values ('readers', tests.make_moment((select id from t where k = 'open_jar'), 'morning', 'live', p_visibility => 'readers'));
insert into t values ('everyone', tests.make_moment((select id from t where k = 'open_jar'), 'afternoon', 'live', p_visibility => 'everyone'));
insert into t values ('only_me', tests.make_moment((select id from t where k = 'open_jar'), 'evening', 'live', p_visibility => 'only_me'));
insert into t values ('checking', tests.make_moment((select id from t where k = 'open_jar'), 'selfie', 'checking', p_visibility => 'readers'));
-- Yesterday's jar, published, in the same zone: one in Manila would share New York's date for half of each day,
-- and the owner can hold only one jar per date.
insert into t values ('old_jar', tests.make_jar('owner', 'readers', published => true, p_days_ago => 1, p_tz => 'America/New_York'));
insert into t values ('published', tests.make_moment((select id from t where k = 'old_jar'), 'ootd', 'live', p_visibility => 'readers'));

-- The keys of the moments `who` gets on the owner's profile, sorted.
create function pg_temp.seen(who text) returns text[] language plpgsql as $$
declare result text[];
begin
  perform tests.act_as(who);
  select array_agg(t.k order by t.k) into result
  from public.profile_moments(tests.id('owner')) p join t on t.id = p.moment_id;
  perform tests.reset_role();
  return coalesce(result, '{}');
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

-- ---------------------------------------------------------------- what each viewer gets
select is(pg_temp.seen('reader'), '{everyone,published,readers}',
          'a reader gets the live moments of an unpublished jar as well as a published one');
select ok(not exists (select 1 from public.jars where id = (select id from t where k = 'open_jar') and public.can_view_jar(tests.id('reader'), jars)),
          'while the unpublished jar itself stays closed to them');
select is(pg_temp.seen('owner'), '{everyone,only_me,published,readers}',
          'the owner gets their live moments, Only me too, but not one still being checked');
select is(pg_temp.seen('outsider'), '{everyone}', 'an outsider gets only the Everyone moment');
select is(pg_temp.seen('blocked'), '{}', 'someone the owner blocked gets nothing');
select is(pg_temp.seen('blocker'), '{}', 'nor does someone who blocked the owner');

-- ---------------------------------------------------------------- the jar's zone and date come with it
select tests.act_as('reader');
select is((select jar_tz || ' ' || jar_local_date from public.profile_moments(tests.id('owner'))
           where moment_id = (select id from t where k = 'readers')),
          'America/New_York ' || (now() at time zone 'America/New_York')::date,
          'each moment carries its jar''s zone and local date, even when the jar is closed to the viewer');
select is((select array_agg(moment_id) from public.profile_moments(tests.id('owner'))),
          (select array_agg(id order by added_at desc, id desc) from public.moments
           where id in (select id from t where k in ('readers', 'everyone', 'published'))),
          'newest added first');
select is((select count(*)::int from public.profile_moments(tests.id('owner'), 2)), 2, 'max_count limits the rows');
select tests.reset_role();

-- ---------------------------------------------------------------- who may call it
select tests.act_as_anon();
select throws_ok($$select * from public.profile_moments(gen_random_uuid())$$, '42501', null, 'anon cannot call it');
select tests.reset_role();
select is((select provolatile from pg_proc where proname = 'profile_moments'), 's'::"char", 'it only reads (stable)');

select * from finish();
rollback;
