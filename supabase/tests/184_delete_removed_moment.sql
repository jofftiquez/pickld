-- 0184: the owner deletes a removed moment from the Moment removed notice. Only the owner, only a removed
-- moment; it disappears for them and an open appeal is withdrawn, while the moment row, the removal decision,
-- its strike, the appeal row, a child-safety incident and the audit trail stay for moderators. Clients can't
-- purge that record by deleting the moment or its jar. Tried as owner, reader, outsider, blocked, moderator and anon.
begin;
\ir _helpers.psql
select plan(35);

select tests.world();
select tests.create_user('flagged');
create temp table t (k text primary key, id uuid);
grant select on t to authenticated, anon, service_role;
insert into t values ('jar', tests.make_jar('owner', 'readers', published => true));
insert into t values ('rm', tests.make_moment((select id from t where k = 'jar'), 'morning', 'checking'));
insert into t values ('rm2', tests.make_moment((select id from t where k = 'jar'), 'evening', 'checking'));
insert into t values ('live', tests.make_moment((select id from t where k = 'jar'), 'selfie', 'live'));
insert into t values ('live2', tests.make_moment((select id from t where k = 'jar'), 'ootd', 'live'));
insert into t values ('fjar', tests.make_jar('flagged', 'readers', published => true));
insert into t values ('csam', tests.make_moment((select id from t where k = 'fjar'), 'whereami', 'checking'));
insert into public.moderation_items (moment_id, source) select id, 'auto_check' from t where k in ('rm', 'rm2');

insert into t select 'i_' || t.k, mi.id from public.moderation_items mi join t on t.id = mi.moment_id;
-- Item ids are read from t: only moderators can read moderation_items.
create function pg_temp.item(p_k text) returns uuid language sql stable as $$
  select id from t where k = 'i_' || p_k
$$;
create function pg_temp.del(p_k text) returns void language sql as $$
  select public.delete_removed_moment((select id from t where k = p_k))
$$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

-- A moderator removes both; the owner asks for a review of the first.
select tests.act_as('moderator');
select public.mod_decide(pg_temp.item('rm'), 'remove', 'sexual');
select public.mod_decide(pg_temp.item('rm2'), 'remove', 'spam');
select tests.act_as('owner');
insert into public.appeals (moderation_item_id, user_id, message) values (pg_temp.item('rm'), auth.uid(), 'it was art');
select tests.reset_role();
insert into t values ('appeal', (select id from public.appeals where moderation_item_id = pg_temp.item('rm')));
select is((select count(*) from public.moderation_items where appeal_id = (select id from t where k = 'appeal')
             and status = 'pending'), 1::bigint, 'setup: the appeal is in the queue');
select is((select count(*) from public.notifications where moment_id = (select id from t where k = 'rm')),
          1::bigint, 'setup: the owner was told about the removal');
create temp table before as select public.strike_count(tests.id('owner')) as strikes;
grant select on before to authenticated;

-- ---------------------------------------------------------------- who may delete it
select tests.act_as('reader');
select throws_ok($$select pg_temp.del('rm')$$, '42501', null, 'a reader cannot delete the owner''s removed moment');
select tests.act_as('outsider');
select throws_ok($$select pg_temp.del('rm')$$, '42501', null, 'an outsider cannot');
select is(public.jar_has_removed_moment((select id from t where k = 'jar')), false,
          'the jar guard''s lookup tells an outsider nothing about someone else''s jar');
select tests.act_as('blocked');
select throws_ok($$select pg_temp.del('rm')$$, '42501', null, 'a blocked user cannot');
select tests.act_as('moderator');
select throws_ok($$select pg_temp.del('rm')$$, '42501', null, 'a moderator cannot delete someone else''s moment');
select tests.act_as_anon();
select throws_ok($$select public.delete_removed_moment(gen_random_uuid())$$, '42501', null, 'anon cannot');

-- ---------------------------------------------------------------- the record can't be purged another way
select tests.act_as('owner');
select throws_ok($$select pg_temp.del('live')$$, '42501', null, 'only a removed moment is deleted this way');
select throws_ok($$delete from public.moments where id = (select id from t where k = 'rm')$$, '42501', null,
                 'the owner cannot hard-delete a removed moment (it would cascade the moderation record)');
select throws_ok($$delete from public.jars where id = (select id from t where k = 'jar')$$, '42501', null,
                 'nor delete the jar that holds it');
select throws_ok($$update public.moments set owner_deleted_at = now() where id = (select id from t where k = 'live')$$,
                 '42501', null, 'clients cannot set owner_deleted_at');
select lives_ok($$delete from public.moments where id = (select id from t where k = 'live2')$$,
                'the owner still deletes a live moment as before');
select tests.reset_role();
select is((select count(*) from public.moments where id = (select id from t where k = 'live2')), 0::bigint,
          'and it is gone');

-- ---------------------------------------------------------------- the owner deletes it
select tests.act_as('owner');
select lives_ok($$select pg_temp.del('rm')$$, 'the owner deletes their removed moment');
select is((select count(*) from public.moments where id = (select id from t where k = 'rm')), 0::bigint,
          'it is gone for the owner');
select lives_ok($$select pg_temp.del('rm')$$, 'deleting it again does nothing');
select is(public.can_appeal(pg_temp.item('rm')), false, 'a deleted moment cannot be appealed');
select is((select count(*) from public.my_removal((select id from t where k = 'rm2'))), 1::bigint,
          'the other removed moment is untouched');
-- The slot is free: a new photo goes into #morning.
select lives_ok($$insert into public.moments (jar_id, user_id, slot, photo_path, thumb_path)
                  values ((select id from t where k = 'jar'), auth.uid(), 'morning',
                          'moments/' || auth.uid() || '/new.webp', 'moments/' || auth.uid() || '/new-t.webp')$$,
                'the slot takes a new moment');

select tests.act_as('reader');
select is((select count(*) from public.moments where id = (select id from t where k = 'rm')), 0::bigint,
          'readers never see it');
select tests.act_as('moderator');
select is((select status || '/' || moderation from public.mod_user_moments(tests.id('owner'))
           where id = (select id from t where k = 'rm')),
          'removed/removed', 'moderators still see it, and its removal, on the owner''s console page');

select tests.reset_role();
select isnt((select owner_deleted_at from public.moments where id = (select id from t where k = 'rm')), null,
            'the row stays, marked deleted by its owner');
select is((select status::text from public.moderation_items where id = pg_temp.item('rm')), 'removed',
          'the removal decision stays');
select is(public.strike_count(tests.id('owner')), (select strikes from before), 'the strike stays');
select is((select status || '/' || message from public.appeals where id = (select id from t where k = 'appeal')),
          'withdrawn/it was art', 'the open appeal is withdrawn and keeps its message');
select is((select count(*) from public.moderation_items where appeal_id = (select id from t where k = 'appeal')),
          0::bigint, 'the withdrawn appeal leaves the queue');
select is((select count(*) from public.audit_log where action = 'owner_delete' and actor_id is null
             and target = 'moment' and target_id = (select id from t where k = 'rm')
             and data = jsonb_build_object('owner', tests.id('owner'), 'appeals_withdrawn', 1)),
          1::bigint, 'an audit row records it, naming the owner in data only (D-36)');
select is((select count(*) from public.notifications where moment_id = (select id from t where k = 'rm')),
          0::bigint, 'the owner''s notifications about it are gone');

-- ---------------------------------------------------------------- no appeal to withdraw
select tests.act_as('owner');
select lives_ok($$select pg_temp.del('rm2')$$, 'a removed moment without an appeal is deleted too');
select throws_ok($$insert into public.appeals (moderation_item_id, user_id) values (pg_temp.item('rm2'), auth.uid())$$,
                 '42501', null, 'and can no longer be appealed');
select throws_ok($$delete from public.jars where id = (select id from t where k = 'jar')$$, '42501', null,
                 'the jar still cannot be deleted while it holds deleted removed moments');

-- ---------------------------------------------------------------- child-safety evidence stays (D-41)
select tests.act_as_service();
select public.moderation_csam_block((select id from t where k = 'csam'), null, 'hash-list', '{}',
                                    'moments/x/full.jpg', 'moments/x/thumb.jpg');
select tests.act_as('flagged');
select lives_ok($$select pg_temp.del('csam')$$, 'the owner of a blocked moment can take it out of their jar');
select tests.reset_role();
select is((select photo_path || ' ' || thumb_path from public.csam_incidents
           where moment_id = (select id from t where k = 'csam')),
          'moments/x/full.jpg moments/x/thumb.jpg', 'the incident keeps the moment and its object keys');
select is((select count(*) from public.moments where id = (select id from t where k = 'csam')), 1::bigint,
          'the moment row stays');

select * from finish();
rollback;
