-- 0195: who_liked lists who liked the caller's own moment or jar, newest first, to the owner only; people_they_read
-- lists the people an author the caller reads reads, newest first, only those in Discover and not read yet. Tried
-- as owner, reader, outsider, blocked user, blocker and anon.
begin;
\ir _helpers.psql
select plan(14);

select tests.world();
create temp table t (k text primary key, id uuid);
grant select on t to authenticated, anon, service_role;
insert into t values ('jar', tests.make_jar('owner', 'everyone', published => true));
insert into t values ('moment', tests.make_moment((select id from t where k = 'jar'), 'morning', 'live', p_visibility => 'everyone'));

-- The reader liked first, the outsider later; a like from before the owner blocked someone stays in the table.
insert into public.reactions (user_id, target, target_id, created_at) values
  (tests.id('reader'), 'moment', (select id from t where k = 'moment'), now() - interval '2 hours'),
  (tests.id('outsider'), 'moment', (select id from t where k = 'moment'), now() - interval '1 hour'),
  (tests.id('blocked'), 'moment', (select id from t where k = 'moment'), now() - interval '30 minutes'),
  (tests.id('reader'), 'jar', (select id from t where k = 'jar'), now());

-- Who `who` gets as likers of the owner's moment (or jar), in order.
create function pg_temp.likers(who text, target text default 'moment') returns text[] language plpgsql as $$
declare result text[];
begin
  perform tests.act_as(who);
  select array_agg(u.name order by ord) into result
  from public.who_liked(target::target_type, (select id from t where k = target)) with ordinality as w(id, username, display_name, avatar_path, liked_at, ord)
  join tests.users u on u.id = w.id;
  perform tests.reset_role();
  return coalesce(result, '{}');
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

-- ---------------------------------------------------------------- who_liked
select is(pg_temp.likers('owner'), '{outsider,reader}',
          'the owner gets who liked their moment, newest first, without someone they blocked');
select is(pg_temp.likers('owner', 'jar'), '{reader}', 'and who liked their jar');
select is(pg_temp.likers('reader'), '{}', 'a reader, who can see the moment and its likes, gets no list');
select is(pg_temp.likers('outsider'), '{}', 'nor does an outsider');
select is(pg_temp.likers('blocked'), '{}', 'nor someone the owner blocked');
select is(pg_temp.likers('blocker'), '{}', 'nor someone who blocked the owner');
select tests.act_as_anon();
select throws_ok($$select * from public.who_liked('moment', gen_random_uuid())$$, '42501', null, 'anon cannot call who_liked');
select tests.reset_role();

-- ---------------------------------------------------------------- people_they_read
-- The owner reads p_old, then p_new, and five people who must not be suggested to their reader.
select tests.create_user(n) from unnest(array['p_old', 'p_new', 'p_minor', 'p_hidden', 'p_known', 'p_asked', 'p_shunned']) n;
insert into public.follows (reader_id, author_id, created_at)
select tests.id('owner'), tests.id(n), now() - (o || ' minutes')::interval
from unnest(array['p_old', 'p_minor', 'p_hidden', 'p_known', 'p_asked', 'p_shunned', 'p_new'], array[70, 60, 50, 40, 30, 20, 10]) as x(n, o);
-- After the follow, which an under-18 author would have turned into a request.
update public.profiles set birthday = current_date - interval '16 years' where id = tests.id('p_minor');
update public.profiles set discoverable = false where id = tests.id('p_hidden');
insert into public.follows (reader_id, author_id) values (tests.id('reader'), tests.id('p_known'));
insert into public.follow_requests (reader_id, author_id) values (tests.id('reader'), tests.id('p_asked'));
insert into public.blocks (blocker_id, blocked_id) values (tests.id('reader'), tests.id('p_shunned'));

create function pg_temp.suggested(who text) returns text[] language plpgsql as $$
declare result text[];
begin
  perform tests.act_as(who);
  select array_agg(u.name order by ord) into result
  from public.people_they_read(tests.id('owner')) with ordinality as s(id, username, display_name, avatar_path, ord)
  join tests.users u on u.id = s.id;
  perform tests.reset_role();
  return coalesce(result, '{}');
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

select is(pg_temp.suggested('reader'), '{p_new,p_old}',
          'a reader gets the people the owner reads, newest first: not under 18, out of Discover, read, asked or blocked');
select is(pg_temp.suggested('outsider'), '{}', 'someone who doesn''t read the owner gets nothing');
select is(pg_temp.suggested('blocked'), '{}', 'nor someone the owner blocked');
select is(pg_temp.suggested('blocker'), '{}', 'nor someone who blocked the owner');
select tests.act_as('reader');
select is((select count(*)::int from public.people_they_read(tests.id('owner'), 1)), 1, 'max_count limits the rows');
select tests.reset_role();
select tests.act_as_anon();
select throws_ok($$select * from public.people_they_read(gen_random_uuid())$$, '42501', null, 'anon cannot call people_they_read');
select tests.reset_role();
select is((select array_agg(distinct provolatile) from pg_proc where proname in ('who_liked', 'people_they_read')),
          array['s'::"char"], 'both only read (stable)');

select * from finish();
rollback;
