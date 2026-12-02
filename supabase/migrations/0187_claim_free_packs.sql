-- 0187 — Paid sticker packs are claimed for free, not handed out (FR-STK-06, FR-STK-07). Additive only: one new
-- function, pack_usable() and one column comment redefined. Nothing is dropped, renamed or deleted.
--
-- Product owner, Dec 2: don't make every pack free at once (0185); people still "buy" a pack, for free, for a
-- limited time. So pack_usable() goes back to 0100's definition (free tier, or a row in owned_packs), and while
-- app_settings.packs_free is on, the shop's Get calls claim_free_pack(), which gives the signed-in user the pack
-- for good: an owned_packs row with source 'free'. fn:store-sync and fn:revenuecat-webhook only ever add or take
-- away 'purchase' rows (0028), so a claimed pack survives every sync, restore and refund check.
--
-- packs_free stays on (0185 turned it on). To end the giveaway (in the Supabase SQL editor):
--   update app_settings set packs_free = false, updated_at = now();
-- Get then goes through the App Store again; everyone keeps the packs they claimed.

comment on column public.app_settings.packs_free is
  'While true, Get on a paid pack claims it for free (claim_free_pack, 0187). Claimed packs are kept after it ends.';

-- 0100's definition: 0185's free-for-everyone condition is gone.
create or replace function public.pack_usable(p public.sticker_packs) returns boolean
language sql stable set search_path = public as $$
  select p.status = 'published'
     and (p.tier = 'free'
          or exists (select 1 from owned_packs o where o.user_id = auth.uid() and o.pack_id = p.id))
$$;

-- The signed-in user claims a paid pack the shop sells right now (0029's sale rule: a store product, inside its
-- window). Returns true when the pack is theirs afterwards; false when the giveaway is off or the pack isn't on
-- sale. A pack they already have keeps its row (a purchase stays a purchase).
create or replace function public.claim_free_pack(p_pack uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_user() or not packs_free() then
    return false;
  end if;
  if not exists (
    select 1 from sticker_packs p
    where p.id = p_pack and p.status = 'published' and p.tier in ('premium', 'seasonal')
      and p.store_product_id is not null
      and (p.available_from is null or p.available_from <= now())
      and (p.available_to is null or p.available_to > now())
  ) then
    return false;
  end if;
  insert into owned_packs (user_id, pack_id, source) values (auth.uid(), p_pack, 'free')
  on conflict (user_id, pack_id) do nothing;
  return true;
end $$;
comment on function public.claim_free_pack(uuid) is
  'Gives the signed-in user a paid pack on sale while app_settings.packs_free is on (0187).';
revoke execute on function public.claim_free_pack(uuid) from public, anon;
grant execute on function public.claim_free_pack(uuid) to authenticated, service_role;
