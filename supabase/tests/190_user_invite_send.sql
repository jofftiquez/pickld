-- INV-09 (0190): emailing an invite code to one waiting account from the console's user page, as a founder, a
-- moderator, a signed-in outsider and anon. Only waiting accounts get a code, the same code again until it is
-- sent, nothing new while a sent one works, a new one once it ran out unused, an account whose email is on the
-- waitlist gets the waitlist's code (linked row or email-only row), sends are audited against the account, and
-- the console's code state follows all of it through to the code being used.
begin;
\ir _helpers.psql
select plan(28);

select tests.create_user('founder', 'moderator');
select tests.create_user('moderator', 'moderator');
select tests.create_user('outsider');
select tests.create_user('member');
select tests.create_user('direct');   -- signed up in the app without a code, never on the waitlist
select tests.create_user('listed');   -- on the waitlist, then signed up in the app (linked row)
select tests.create_user('oldform');  -- on the first waitlist form (email-only row), then signed up
update public.profiles set status = 'waiting' where id in (tests.id('direct'), tests.id('listed'), tests.id('oldform'));
insert into public.waitlist (email, user_id) values
  ('listed@tests.pickld.test', tests.id('listed')),
  ('OldForm@tests.pickld.test', null);

create function tests.act_as_founder(p_name text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', tests.id(p_name), 'role', 'authenticated', 'aud', 'authenticated',
    'app_metadata', jsonb_build_object('provider', 'email', 'role', 'moderator', 'founder', true))::text, true);
end $$;

create table tests.released (batch int, name text, email text, code text);
grant all on tests.released to authenticated;
create function tests.release(p_batch int, p_name text) returns text language plpgsql as $$
declare out text;
begin
  perform tests.act_as_founder('founder');
  insert into tests.released select p_batch, p_name, r.email, r.code from public.user_invite_release(tests.id(p_name)) r;
  perform tests.reset_role();
  select email into out from tests.released where batch = p_batch and name = p_name;
  return out;
end $$;
create function tests.code_of(p_batch int, p_name text) returns text language sql as $$
  select code from tests.released where batch = p_batch and name = p_name
$$;
create function tests.mark(p_name text) returns int language plpgsql as $$
declare n int;
begin
  perform tests.act_as_founder('founder');
  n := public.user_invite_mark_sent(tests.id(p_name));
  perform tests.reset_role();
  return n;
end $$;
create function tests.state(p_name text) returns text language plpgsql as $$
declare j jsonb;
begin
  perform tests.act_as('moderator');
  j := public.mod_user_invite_code(tests.id(p_name));
  perform tests.reset_role();
  return concat_ws(':', j ->> 'waiting', j ->> 'waitlist', coalesce(j ->> 'code', '-'), j ->> 'can_send');
end $$;

-- ---------------------------------------------------------------- who may call
select ok(not has_function_privilege('anon', 'public.user_invite_release(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.user_invite_mark_sent(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.mod_user_invite_code(uuid)', 'execute')
          and not has_function_privilege('authenticated', 'public.user_invite_waitlist_email(uuid)', 'execute'),
          'anon can''t send or look; nobody calls the waitlist lookup directly');
select tests.act_as('moderator');
select throws_ok(format('select * from public.user_invite_release(%L)', tests.id('direct')), '42501', null,
                 'a moderator who isn''t a founder can''t release a code');
select throws_ok(format('select public.user_invite_mark_sent(%L)', tests.id('direct')), '42501', null,
                 'or mark one sent');
select tests.act_as('outsider');
select throws_ok(format('select public.mod_user_invite_code(%L)', tests.id('direct')), '42501', null,
                 'an outsider can''t see an account''s code');
select tests.act_as('direct');
select throws_ok(format('select * from public.user_invite_release(%L)', tests.id('direct')), '42501', null,
                 'nor can the account itself release one');
select tests.reset_role();
select is((select count(*)::int from public.user_invite_codes), 0, 'nobody refused made a code');

-- ---------------------------------------------------------------- an account that signed up directly
select is(tests.state('direct'), 'true:false:-:true', 'a direct sign-up is waiting, not on the waitlist, can be sent one');
select is(tests.state('member'), 'false:false:-:false', 'an active member can''t');
select is(tests.release(1, 'member'), null, 'and releasing to them gives nothing');
select is(tests.release(1, 'direct'), 'direct@tests.pickld.test', 'the direct sign-up gets a code at their account email');
select ok((select c.kind = 'waitlist' and c.max_uses = 1 and c.uses = 0 and c.created_by = tests.id('founder')
           from public.invite_codes c where c.code = tests.code_of(1, 'direct')),
          'a single-use waitlist code made by the founder');
select is(tests.release(2, 'direct'), 'direct@tests.pickld.test', 'released again before the email went out');
select is(tests.code_of(2, 'direct'), tests.code_of(1, 'direct'), 'with the same code, so a retry sends the same email');

select is(tests.mark('direct'), 1, 'marked sent');
select is((select concat_ws(':', target, target_id = tests.id('direct'), data) from public.audit_log
           where action = 'user_invite_sent' and actor_id = tests.id('founder')),
          'profile:t:{}', 'one audit row naming the account, without the email or the code');
select is(tests.release(3, 'direct'), null, 'nothing new while the sent code still works');
select is(tests.state('direct'), 'true:false:sent:false', 'the console shows it sent');

update public.invite_codes set expires_at = now() - interval '1 second' where code = tests.code_of(1, 'direct');
select is(tests.state('direct'), 'true:false:expired:true', 'a code that ran out unused can be replaced');
select tests.release(4, 'direct');
select isnt(tests.code_of(4, 'direct'), tests.code_of(1, 'direct'), 'and is replaced with a new code');
select is(tests.mark('direct'), 1, 'the new code is marked sent');

select tests.act_as('direct');
select is(public.invite_redeem(tests.code_of(4, 'direct')) ->> 'result', 'joined', 'the account uses it and joins');
select tests.reset_role();
select is(tests.state('direct'), 'false:false:used:false', 'then the console shows it used');

-- ---------------------------------------------------------------- accounts whose email is on the waitlist
select is(tests.release(5, 'listed') || ' ' || tests.release(5, 'oldform'),
          'listed@tests.pickld.test OldForm@tests.pickld.test',
          'an account on the waitlist, linked or by the same email, gets the waitlist''s code');
select is((select count(*)::int from public.waitlist w join tests.released r on r.code = w.invite_code
           where r.batch = 5), 2, 'the codes are kept on the waitlist rows');
select is((select count(*)::int from public.user_invite_codes where user_id in (tests.id('listed'), tests.id('oldform'))),
          0, 'not as account codes');
select is(tests.mark('listed'), 1, 'marked sent');
select ok((select invited_at is not null from public.waitlist where user_id = tests.id('listed')),
          'on the waitlist row, so the Waitlist page shows it sent and no batch sends another');
select is(tests.state('listed'), 'true:true:sent:false', 'the console shows it sent from the waitlist');

select * from finish();
rollback;
