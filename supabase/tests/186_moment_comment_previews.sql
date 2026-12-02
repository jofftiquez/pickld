-- 0186: moment_comment_previews returns each moment's two newest checked comments, read as the viewer: the same
-- comments the Comments screen shows them (the moment's visibility, no deleted comments, no blocked people), minus
-- comments still being checked. Tried as owner, reader, outsider, blocked user, blocker and anon.
begin;
\ir _helpers.psql
select plan(14);

select tests.world();
create temp table t (k text primary key, id uuid);
grant select on t to authenticated, anon, service_role;
insert into t values ('jar', tests.make_jar('owner', 'readers', published => true));
insert into t values ('readers', tests.make_moment((select id from t where k = 'jar'), 'morning', 'live', p_visibility => 'readers'));
insert into t values ('everyone', tests.make_moment((select id from t where k = 'jar'), 'afternoon', 'live', p_visibility => 'everyone'));
insert into t values ('only_me', tests.make_moment((select id from t where k = 'jar'), 'evening', 'live', p_visibility => 'only_me'));

-- Comments, oldest first, written as the database owner so their state and time are exact.
insert into public.comments (jar_id, moment_id, user_id, body, is_hidden, created_at, deleted_at)
select (select id from t where k = 'jar'), (select id from t where k = m), tests.id(who), body, hidden,
       now() - make_interval(mins => mins_ago), case when deleted then now() end
from (values
  ('readers', 'reader', 'first', false, 50, false),
  ('readers', 'owner', 'second', false, 40, false),
  ('readers', 'reader', 'third', false, 30, false),
  ('readers', 'reader', 'deleted', false, 20, true),
  ('readers', 'reader', 'checking', true, 10, false),
  ('everyone', 'outsider', 'hello from outside', false, 30, false),
  ('everyone', 'blocked', 'from the blocked one', false, 20, false),
  ('only_me', 'owner', 'note to self', false, 10, false)
) as v(m, who, body, hidden, mins_ago, deleted);

-- The bodies `who` gets for the given moments, newest first within each moment, moments in the order given.
create function pg_temp.previews(who text, keys text[]) returns text[] language plpgsql as $$
declare result text[];
begin
  perform tests.act_as(who);
  select array_agg(p.body order by array_position(keys, t.k), p.created_at desc) into result
  from public.moment_comment_previews((select array_agg(id order by array_position(keys, k)) from t where k = any(keys))) p
  join t on t.id = p.moment_id;
  perform tests.reset_role();
  return coalesce(result, '{}');
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

-- ---------------------------------------------------------------- the two newest checked comments
select is(pg_temp.previews('reader', '{readers}'), '{third,second}',
          'a reader gets the two newest comments: not the deleted one, not one still being checked');
select is(pg_temp.previews('owner', '{readers}'), '{third,second}', 'the owner gets the same two');
select is(pg_temp.previews('reader', '{readers,everyone}'),
          '{third,second,"from the blocked one","hello from outside"}',
          'one call covers several moments, at most two each');

-- ---------------------------------------------------------------- the moment's visibility decides
select is(pg_temp.previews('outsider', '{readers}'), '{}', 'an outsider gets nothing from a Readers moment');
select is(pg_temp.previews('outsider', '{everyone}'), '{"from the blocked one","hello from outside"}',
          'but does from an Everyone moment');
select is(pg_temp.previews('blocked', '{readers}'), '{}', 'someone the owner blocked gets nothing');
select is(pg_temp.previews('blocker', '{readers,everyone}'), '{}', 'nor does someone who blocked the owner');
select is(pg_temp.previews('owner', '{only_me}'), '{"note to self"}', 'the owner reads their Only me moment''s comment');
select is(pg_temp.previews('reader', '{only_me}'), '{}', 'a reader never gets an Only me moment''s comments');

-- ---------------------------------------------------------------- blocks between the viewer and the commenter
select is(pg_temp.previews('owner', '{everyone}'), '{"hello from outside"}',
          'the owner does not see a comment by someone they blocked');
select is(pg_temp.previews('reader', '{everyone}'), '{"from the blocked one","hello from outside"}',
          'a reader with no block sees it');

-- ---------------------------------------------------------------- the author's name comes with it
select tests.act_as('reader');
select is((select author_display_name || ' @' || author_username from public.moment_comment_previews(
             array[(select id from t where k = 'readers')]) order by created_at desc limit 1),
          'Reader @t_reader', 'each preview carries its author''s name and username');
select tests.reset_role();

-- ---------------------------------------------------------------- who may call it
select tests.act_as_anon();
select throws_ok($$select * from public.moment_comment_previews(array[gen_random_uuid()])$$, '42501', null,
                 'anon cannot call it');
select tests.reset_role();
select is((select provolatile from pg_proc where proname = 'moment_comment_previews'), 's'::"char",
          'it only reads (stable)');

select * from finish();
rollback;
