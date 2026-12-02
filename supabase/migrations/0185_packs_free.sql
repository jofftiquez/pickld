-- 0185 — Every sticker pack is free until the founders set packs to paid (FR-STK-06, FR-STK-07). Additive only: one new settings
-- column, one new function, and pack_usable() redefined. Nothing is dropped, renamed or deleted, and no purchase,
-- price, tier or owned_packs row changes.
--
-- Product owner, Dec 2: every pack is free until we set it to paid later. While app_settings.packs_free is true, every
-- published premium or seasonal pack that is out (available_from passed) is usable by every signed-in user, so the
-- Stickers tool, My stickers, the shop and Pack preview treat it as theirs and nobody is asked to pay. Earned packs
-- (Milestones) still need their milestones (sticker_usable, 0012), and drafts stay unusable (0100).
--
-- This migration turns it on. To make packs paid again (in the Supabase SQL editor):
--   update app_settings set packs_free = false, updated_at = now();
-- Packs then go back to their buyers only. Moments that used a pack still draw it (viewing is never gated,
-- FR-STK-04).

alter table public.app_settings add column packs_free boolean not null default false;
comment on column public.app_settings.packs_free is
  'While true, every published premium and seasonal pack is usable by everyone: free until set to paid (0185).';
update public.app_settings set packs_free = true, updated_at = now();

create or replace function public.packs_free() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select packs_free from app_settings where id), false)
$$;
comment on function public.packs_free() is 'Whether every paid sticker pack is free right now (0185).';
revoke execute on function public.packs_free() from public;
grant execute on function public.packs_free() to authenticated, service_role;

-- 0100's definition plus the free period.
create or replace function public.pack_usable(p public.sticker_packs) returns boolean
language sql stable set search_path = public as $$
  select p.status = 'published'
     and (p.tier = 'free'
          or (p.tier in ('premium', 'seasonal')
              and (p.available_from is null or p.available_from <= now())
              and packs_free())
          or exists (select 1 from owned_packs o where o.user_id = auth.uid() and o.pack_id = p.id))
$$;
