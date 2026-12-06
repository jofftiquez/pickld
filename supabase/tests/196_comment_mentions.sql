-- 0196: an @username in a comment tells that person once the comment is checked, by the caption rule (mutual
-- readers, no block, active) and only when they can read the thread. Tried with the owner, a reader (who writes),
-- an outsider, someone blocked either way, a muter and someone who can't see the moment.
begin;
\ir _helpers.psql
select plan(11);

select tests.world();
select tests.create_user(n) from unnest(array['friend', 'stranger', 'muter', 'shunner']) n;
create temp table t (k text primary key, id uuid);
grant select on t to authenticated, anon, service_role;
insert into t values ('jar', tests.make_jar('owner', 'readers', published => true));
insert into t values ('moment', tests.make_moment((select id from t where k = 'jar'), 'morning', 'live'));

-- The reader and friend, stranger, muter and shunner read each other; all but the stranger read the owner, so the
-- stranger can't see the owner's readers-only moment. The outsider reads the owner but not the reader.
insert into public.follows (reader_id, author_id)
select tests.id(a), tests.id(b) from (values
  ('reader', 'friend'), ('friend', 'reader'), ('reader', 'stranger'), ('stranger', 'reader'),
  ('reader', 'muter'), ('muter', 'reader'), ('reader', 'shunner'), ('shunner', 'reader'),
  ('friend', 'owner'), ('muter', 'owner'), ('shunner', 'owner'), ('outsider', 'owner')) f(a, b);
insert into public.mutes (muter_id, muted_id) values (tests.id('muter'), tests.id('reader'));
insert into public.blocks (blocker_id, blocked_id) values (tests.id('shunner'), tests.id('reader'));

-- The reader comments on the owner's moment, naming everyone, and on the jar, naming the friend.
select tests.act_as('reader');
insert into public.comments (jar_id, moment_id, user_id, body)
values ((select id from t where k = 'jar'), (select id from t where k = 'moment'), tests.id('reader'),
        'Look @t_friend @t_stranger @t_outsider @t_muter @t_shunner @t_blocked @t_owner.');
insert into public.comments (jar_id, user_id, body)
values ((select id from t where k = 'jar'), tests.id('reader'), 'Same day as ours, @t_friend');
select tests.reset_role();
insert into t select 'mc', id from public.comments where moment_id = (select id from t where k = 'moment');
insert into t select 'jc', id from public.comments where jar_id = (select id from t where k = 'jar') and moment_id is null;

create function pg_temp.told(p_type text default 'comment_mention') returns text[] language sql as $$
  select coalesce(array_agg(u.name order by u.name), '{}')
  from public.notifications n join tests.users u on u.id = n.user_id
  where n.type = p_type and n.comment_id in (select id from t where k in ('mc', 'jc'))
$$;

select is(pg_temp.told(), '{}', 'nobody is told while the comment is being checked');

select tests.act_as_service();
select public.moderation_apply_comment((select id from t where k = 'mc'), 'approve', 'test');
select tests.reset_role();

select is(pg_temp.told(), '{friend}',
          'once checked, only the friend is told: not someone who can''t see the moment, isn''t a mutual reader, muted the writer or is blocked either way');
select is((select count(*)::int from public.notifications
           where user_id = tests.id('friend') and type = 'comment_mention' and actor_id = tests.id('reader')
             and comment_id = (select id from t where k = 'mc') and moment_id = (select id from t where k = 'moment')
             and jar_id = (select id from t where k = 'jar')),
          1, 'the mention carries the writer, the comment, its moment and its jar');
select is(pg_temp.told('comment'), '{owner}', 'the owner gets the usual comment notification');
select is((select count(*)::int from public.notifications where user_id = tests.id('owner')
             and comment_id = (select id from t where k = 'mc')),
          1, 'and isn''t told a second time for being mentioned');

select tests.act_as('friend');
select is((select count(*)::int from public.comments where id = (select id from t where k = 'mc')), 1,
          'the friend can read the comment they were told about');
select tests.act_as('stranger');
select is((select count(*)::int from public.comments where id = (select id from t where k = 'mc')), 0,
          'the stranger, who was named but not told, can''t read it');
select tests.reset_role();

select tests.act_as_service();
select public.moderation_apply_comment((select id from t where k = 'jc'), 'approve', 'test');
select tests.reset_role();
select is((select count(*)::int from public.notifications
           where user_id = tests.id('friend') and type = 'comment_mention'
             and comment_id = (select id from t where k = 'jc') and moment_id is null),
          1, 'a mention in a jar''s own thread tells them too, without a moment');

select tests.act_as('reader');
select throws_ok(format('select public.can_mention_in_comment(%L, %L, %L, null)', tests.id('reader'), tests.id('friend'),
                        (select id from t where k = 'jar')),
                 '42501', null, 'the app cannot call can_mention_in_comment');
select tests.reset_role();

-- The push follows Tags and mentions, and settles during a break.
update public.notification_prefs set tag = false where user_id = tests.id('friend');
select count(*) from public.push_take(interval '0 seconds');
select is((select array_agg(distinct push_result) from public.notifications
           where user_id = tests.id('friend') and type = 'comment_mention'),
          array['muted'], 'with Tags and mentions off, a comment mention isn''t pushed');
select ok(exists (select 1 from pg_constraint where conname = 'notifications_type_known'
                  and pg_get_constraintdef(oid) like '%comment_mention%'), 'comment_mention is a known notification type');

select * from finish();
rollback;
