-- 0194 — Calm streak (Joff, D: calm streak). Additive: one column, one owner-only table and two triggers. Nothing
-- is dropped or rewritten; the backfills fill only the new column and table.
--
--   * notification_prefs.show_streak: whether the owner sees their streak on Today. Owner-only like the rest of
--     the row (RLS, 0019). It starts on for adults and off for accounts under 18 (as Discover does, 0150); turning
--     18 doesn't change it. Off hides the streak everywhere; nothing about it is deleted.
--   * break_periods: when each Take a break ran (0180 keeps only the current break_until). The streak skips
--     days on a break, so a break never ends a run. Only the owner reads it; only the trigger writes it.
--   * The streak itself is worked out in the app from the owner's jar dates (moment_count > 0) and these
--     periods. It is never shown to anyone else and never sends a notification.

alter table public.notification_prefs add column show_streak boolean not null default true;
comment on column public.notification_prefs.show_streak is
  'Calm streak (0194): show the owner''s streak on Today. Off for accounts under 18 when the row is made.';
grant update (show_streak) on public.notification_prefs to authenticated;

-- Streak notes: a few gentle local notifications about the streak (a milestone, a rest day used, a break over, and
-- a last-call note on a day that would end the run). The app schedules them on the phone; they keep quiet hours
-- and Take a break. Off until the person turns them on, as reminders are ones people set.
alter table public.notification_prefs add column streak_notes boolean not null default false;
comment on column public.notification_prefs.streak_notes is
  'Calm streak (0194): the app schedules streak notes on the phone. Off until the person turns them on.';
grant update (streak_notes) on public.notification_prefs to authenticated;

-- New rows: off when the profile is under 18. The row is made by profiles_create_notification_prefs (0019).
create or replace function public.notification_prefs_streak_default() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles p where p.id = new.user_id
             and p.birthday > (current_date - interval '18 years')::date) then
    new.show_streak := false;
  end if;
  return new;
end $$;
revoke execute on function public.notification_prefs_streak_default() from public, anon, authenticated;
create trigger notification_prefs_streak_default before insert on public.notification_prefs
  for each row execute function public.notification_prefs_streak_default();

-- Existing rows of accounts under 18 start off too. updated_at is left as it was (it isn't a change the person made).
alter table public.notification_prefs disable trigger notification_prefs_touch;
update public.notification_prefs np set show_streak = false
from public.profiles p
where p.id = np.user_id and p.birthday > (current_date - interval '18 years')::date;
alter table public.notification_prefs enable trigger notification_prefs_touch;

create table public.break_periods (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  check (ends_at >= starts_at)
);
comment on table public.break_periods is
  'Take a break history (0194): one row per break, kept by notification_prefs_log_break. Owner-only; the calm streak skips these days.';
create index break_periods_user on public.break_periods (user_id, starts_at desc);

alter table public.break_periods enable row level security;
create policy break_periods_owner_select on public.break_periods for select to authenticated
  using (user_id = auth.uid());
revoke all on public.break_periods from anon, authenticated;
grant select on public.break_periods to authenticated;

-- A break that starts adds a row; one that is moved or ended early moves the current row's end.
create or replace function public.notification_prefs_log_break() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cur bigint;
begin
  if new.break_until is not distinct from old.break_until then return new; end if;
  select b.id into cur from break_periods b
  where b.user_id = new.user_id and b.ends_at > now()
  order by b.starts_at desc limit 1;
  if cur is not null then
    update break_periods set ends_at = greatest(starts_at, case when new.break_until > now() then new.break_until else now() end)
    where id = cur;
  elsif new.break_until > now() then
    insert into break_periods (user_id, starts_at, ends_at) values (new.user_id, now(), new.break_until);
  end if;
  return new;
end $$;
revoke execute on function public.notification_prefs_log_break() from public, anon, authenticated;
create trigger notification_prefs_log_break after update of break_until on public.notification_prefs
  for each row execute function public.notification_prefs_log_break();

-- Breaks running now: their start isn't known, so they count from the last change to the row.
insert into public.break_periods (user_id, starts_at, ends_at)
select np.user_id, least(np.updated_at, now()), np.break_until
from public.notification_prefs np
where np.break_until > now();
