-- 0184 — The owner deletes a removed moment from the Moment removed notice (FR-SAF-05, FR-PUB-07; rule 1,
-- D-36, D-41). Additive only: one column on moments, one more value in appeals' status check, guard triggers,
-- one function, and can_appeal() gains one condition. No row is dropped or rewritten.
--
-- A removed moment is the moderation and appeal record (0013): its moderation_items, appeals and strikes
-- (strike_count joins through moments, 0041) all hang off the row and cascade with it. So the owner's delete
-- of a removed moment never deletes the row. delete_removed_moment() instead
--   * sets moments.owner_deleted_at, which hides the moment from every client, its owner included (nobody
--     else could see it anyway); moderators still see it through the console's functions. Its slot was already free (0013's
--     moments_slot_holder_key leaves removed moments out); the app stops showing the Removed tile, so the
--     owner can fill the slot again,
--   * withdraws an open review request: the appeal becomes 'withdrawn' (row and message kept) and its
--     undecided queue item leaves the queue, since nobody is waiting for the answer any more,
--   * drops the owner's notifications about the moment (a hard delete would cascade them), and
--   * writes an audit row. Its actor is null: D-36 refuses account deletion to anyone named as an actor in
--     the audit log, and an owner's delete mustn't stop them deleting their account. The owner is in data.
-- The removal decision, its strike, reports, the photo objects (nothing deletes them) and any csam_incidents
-- row (0040) all stay.
--
-- Clients can no longer purge that record another way: a client's delete of a removed moment, or of a jar
-- holding one (the cascade runs as the table owner, so the moment guard can't see the client), is refused,
-- and only the server sets owner_deleted_at.

-- ---------------------------------------------------------------- the column
alter table public.moments add column owner_deleted_at timestamptz;
comment on column public.moments.owner_deleted_at is
  'Set by delete_removed_moment() when the owner deletes a removed moment (0184): hidden from clients, kept for moderators.';
-- Not in the authenticated column grant: nobody but the server needs it.

create policy moments_owner_deleted_select on public.moments as restrictive for select to authenticated
  using (owner_deleted_at is null);

-- ---------------------------------------------------------------- withdrawn appeals
alter table public.appeals drop constraint appeals_status_check;
alter table public.appeals add constraint appeals_status_check
  check (status in ('open', 'overturned', 'upheld', 'withdrawn'));

-- ---------------------------------------------------------------- guards
-- Runs as the caller, so is_client_role() tells the app from the server.
create or replace function public.moments_guard_owner_delete() returns trigger
language plpgsql as $$
begin
  if not public.is_client_role() then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    if old.status = 'removed' then
      raise exception 'a removed moment is kept as the moderation record; delete_removed_moment() takes it out of your jar'
        using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    new.owner_deleted_at := null;
  elsif new.owner_deleted_at is distinct from old.owner_deleted_at then
    raise exception 'owner_deleted_at is set by the server' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger moments_guard_owner_delete before insert or update or delete on public.moments
  for each row execute function public.moments_guard_owner_delete();

-- Security definer so it also finds removed moments the owner already deleted (hidden by RLS). Only the
-- caller's own moments count, so it tells nobody anything about someone else's jar (jars_delete only lets
-- the owner delete a jar anyway).
create or replace function public.jar_has_removed_moment(p_jar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from moments where jar_id = p_jar and user_id = auth.uid() and status = 'removed')
$$;
revoke execute on function public.jar_has_removed_moment(uuid) from public, anon;
grant execute on function public.jar_has_removed_moment(uuid) to authenticated;

create or replace function public.jars_guard_removed_delete() returns trigger
language plpgsql as $$
begin
  if public.is_client_role() and public.jar_has_removed_moment(old.id) then
    raise exception 'a jar with a removed moment is kept as the moderation record' using errcode = '42501';
  end if;
  return old;
end $$;
create trigger jars_guard_removed_delete before delete on public.jars
  for each row execute function public.jars_guard_removed_delete();

-- ---------------------------------------------------------------- a deleted moment can't be appealed
create or replace function public.can_appeal(item uuid, uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from moderation_items mi
    left join moments m on m.id = mi.moment_id
    left join comments c on c.id = mi.comment_id
    where mi.id = item and mi.status = 'removed' and mi.source in ('auto_check', 'report')
      and (m.user_id = uid or c.user_id = uid)
      and m.owner_deleted_at is null
  )
$$;

-- ---------------------------------------------------------------- delete_removed_moment
-- Only the owner, only a removed moment. Asking again for one already deleted does nothing.
create or replace function public.delete_removed_moment(p_moment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  m moments;
  withdrawn uuid[];
begin
  select * into m from moments where id = p_moment and user_id = auth.uid() for update;
  if m.id is null or m.status <> 'removed' then
    raise exception 'only your own removed moment can be deleted here' using errcode = '42501';
  end if;
  if m.owner_deleted_at is not null then
    return;
  end if;

  update moments set owner_deleted_at = now() where id = m.id;

  with w as (
    update appeals a set status = 'withdrawn'
    from moderation_items mi
    where mi.id = a.moderation_item_id and mi.moment_id = m.id and a.status = 'open'
    returning a.id
  )
  select coalesce(array_agg(id), '{}') into withdrawn from w;
  delete from moderation_items where appeal_id = any (withdrawn) and status in ('pending', 'escalated');

  delete from notifications where user_id = m.user_id and moment_id = m.id;

  insert into audit_log (actor_id, action, target, target_id, data)
  values (null, 'owner_delete', 'moment', m.id,
          jsonb_build_object('owner', m.user_id, 'appeals_withdrawn', cardinality(withdrawn)));
end $$;
comment on function public.delete_removed_moment(uuid) is
  'The owner deletes their removed moment (0184): hidden from them, open appeal withdrawn, moderation record kept.';
revoke execute on function public.delete_removed_moment(uuid) from public, anon;
grant execute on function public.delete_removed_moment(uuid) to authenticated;
