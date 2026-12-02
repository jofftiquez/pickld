-- 0190 (INV-09): founders email an invite code to a waiting account from the console's user page, for people who
-- signed up in the app without a code and never joined the waitlist, so the waitlist's "Send codes" never reaches
-- them. Additive: one table and four functions; nothing is dropped, renamed or rewritten.
--
--   user_invite_codes            the code made for an account that isn't on the waitlist, and when it was emailed
--   user_invite_release(user)    founders: the account's email and a code, if it still needs one, for fn:waitlist-send
--   user_invite_mark_sent(user)  founders: records that the email went out, starts the code's 14 days, audits it
--   mod_user_invite_code(user)   moderators: the state of the account's code and whether it can be sent one now
--
-- An account needs a code while it is waiting (it signed up during the invite period without one) and has an email.
-- When its email is on the waitlist (the row linked to the account, or an email-only row with the same address),
-- the code is the waitlist's: these call waitlist_release_to() and waitlist_mark_sent() (0183, 0143) for that
-- email, so the Waitlist page shows it as sent and no batch sends a second one. Otherwise the code is kept in
-- user_invite_codes under the same rules: a single-use waitlist-kind code, the same code again until it is sent,
-- nothing new while a sent one still works, and a new one once a sent one ran out unused. The audit row names the
-- account, never the email or the code.

create table public.user_invite_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  invite_code text not null unique references public.invite_codes (code) on delete cascade,
  invited_at timestamptz
);
comment on table public.user_invite_codes is
  'The invite code a founder emailed to a waiting account that isn''t on the waitlist (INV-09, 0190). Functions only.';
comment on column public.user_invite_codes.invited_at is 'When the email with invite_code last went out.';
alter table public.user_invite_codes enable row level security;
revoke all on public.user_invite_codes from public, anon, authenticated;

-- The account's waitlist email: the row linked to it first, else an email-only row with its auth email.
create or replace function public.user_invite_waitlist_email(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select w.email::text
  from waitlist w
  left join auth.users u on u.id = p_user
  where w.user_id = p_user or (w.user_id is null and u.email is not null and w.email = u.email::citext)
  order by w.user_id is not null desc
  limit 1
$$;
revoke execute on function public.user_invite_waitlist_email(uuid) from public, anon, authenticated;

-- No row when the account doesn't need a code: not waiting, no email, or sent one that still works.
create or replace function public.user_invite_release(p_user uuid)
returns table (email text, code text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  actor uuid := invite_founder();
  addr text;
  wl text;
  r record;
  c text;
begin
  -- Locks the profile, so two sends at once make one code.
  select u.email::text into addr
  from profiles p join auth.users u on u.id = p.id
  where p.id = p_user and p.status = 'waiting' and coalesce(u.email, '') <> ''
  for update of p;
  if addr is null then
    return;
  end if;
  wl := user_invite_waitlist_email(p_user);
  if wl is not null then
    return query select * from waitlist_release_to(array[wl]);
    return;
  end if;
  select uc.invite_code as old_code, uc.invited_at as sent_at, ic.uses as old_uses, ic.expires_at as old_end
  into r
  from user_invite_codes uc join invite_codes ic on ic.code = uc.invite_code
  where uc.user_id = p_user;
  if r.sent_at is not null and not (r.old_uses = 0 and r.old_end <= now()) then
    return; -- sent a code that still works
  end if;
  if r.old_code is not null and r.sent_at is null and r.old_uses = 0 and r.old_end > now() then
    c := r.old_code; -- made by an earlier release that was never sent: the same code again
  else
    loop
      c := invite_token(6);
      begin
        insert into invite_codes (code, kind, expires_at, created_by)
        values (c, 'waitlist', now() + interval '14 days', actor);
        exit;
      exception when unique_violation then
        null; -- the code is taken: draw again
      end;
    end loop;
    insert into user_invite_codes (user_id, invite_code) values (p_user, c)
    on conflict (user_id) do update set invite_code = excluded.invite_code, invited_at = null;
  end if;
  email := addr;
  code := c;
  expires_at := now() + interval '14 days';
  return next;
end $$;
comment on function public.user_invite_release(uuid) is
  'Founders: email and a single-use invite code for this waiting account, if it still needs one (INV-09, 0190).';
revoke execute on function public.user_invite_release(uuid) from public, anon;
grant execute on function public.user_invite_release(uuid) to authenticated;

-- After fn:waitlist-send's email went out: invited_at, and the code's 14 days start now. Returns 1, or 0.
create or replace function public.user_invite_mark_sent(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  actor uuid := invite_founder();
  wl text := user_invite_waitlist_email(p_user);
  n int;
begin
  if wl is not null then
    n := waitlist_mark_sent(array[wl]);
  else
    with sent as (
      update user_invite_codes uc set invited_at = now()
      from invite_codes ic
      where ic.code = uc.invite_code and ic.uses = 0 and uc.user_id = p_user
      returning uc.invite_code
    )
    update invite_codes ic set expires_at = now() + interval '14 days' from sent where ic.code = sent.invite_code;
    get diagnostics n = row_count;
  end if;
  if n > 0 then
    insert into audit_log (actor_id, action, target, target_id) values (actor, 'user_invite_sent', 'profile', p_user);
  end if;
  return n;
end $$;
comment on function public.user_invite_mark_sent(uuid) is
  'Founders: marks this account''s invite code as emailed and starts its 14 days (INV-09, 0190). Returns the count.';
revoke execute on function public.user_invite_mark_sent(uuid) from public, anon;
grant execute on function public.user_invite_mark_sent(uuid) to authenticated;

-- For the console's user page. code: null (never sent), sent (still works), used, or expired (ran out unused).
-- can_send: user_invite_release() would give the account a code now. Null for an unknown account.
create or replace function public.mod_user_invite_code(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  st profile_status;
  has_email boolean;
  wl text;
  sent_at timestamptz;
  used int;
  ends timestamptz;
  admitted timestamptz;
  state text;
begin
  perform mod_require_moderator();
  select p.status, coalesce(u.email, '') <> '' into st, has_email
  from profiles p left join auth.users u on u.id = p.id
  where p.id = p_user;
  if st is null then
    return null;
  end if;
  wl := user_invite_waitlist_email(p_user);
  if wl is not null then
    select w.invited_at, ic.uses, ic.expires_at, w.admitted_at into sent_at, used, ends, admitted
    from waitlist w left join invite_codes ic on ic.code = w.invite_code
    where w.email = wl::citext;
  else
    select uc.invited_at, ic.uses, ic.expires_at into sent_at, used, ends
    from user_invite_codes uc join invite_codes ic on ic.code = uc.invite_code
    where uc.user_id = p_user;
  end if;
  state := case when sent_at is null then null when used > 0 then 'used' when ends <= now() then 'expired' else 'sent' end;
  return jsonb_build_object(
    'waiting', st = 'waiting',
    'has_email', has_email,
    'waitlist', wl is not null,
    'code', state,
    'invited_at', sent_at,
    'expires_at', case when state = 'sent' then ends end,
    'can_send', st = 'waiting' and has_email and admitted is null and (state is null or state = 'expired'));
end $$;
comment on function public.mod_user_invite_code(uuid) is
  'Moderators: whether this account was emailed an invite code, its state, and whether it can be sent one (0190).';
revoke execute on function public.mod_user_invite_code(uuid) from public, anon;
grant execute on function public.mod_user_invite_code(uuid) to authenticated;
