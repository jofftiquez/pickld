-- 0185: every paid pack is free while app_settings.packs_free is on (until packs are set to paid). Earned packs still need their
-- milestones, drafts and packs not out yet stay unusable, and turning it off gives packs back to buyers only.
begin;
\ir _helpers.psql
select plan(10);

select tests.world();

-- A pack that isn't out yet and a draft.
insert into public.sticker_packs (id, slug, name, tier, store_product_id, sort, description, available_from) values
  ('00000000-0000-0000-0000-00000000f001', 'free-later', 'Later', 'premium', 'me.pickld.pack.free_later', 998, 'Later.', now() + interval '1 day');
insert into public.sticker_packs (id, slug, name, tier, store_product_id, sort, description, status) values
  ('00000000-0000-0000-0000-00000000f002', 'free-draft', 'Draft', 'premium', 'me.pickld.pack.free_draft', 999, 'Draft.', 'draft');

create function pg_temp.paid_usable() returns int language sql as $$
  select count(*)::int from public.sticker_packs p where p.pack_usable and p.tier in ('premium', 'seasonal')
$$;
create function pg_temp.paid_out() returns int language sql as $$
  select count(*)::int from public.sticker_packs p
  where p.tier in ('premium', 'seasonal') and p.status = 'published' and (p.available_from is null or p.available_from <= now())
$$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

select is((select packs_free from public.app_settings), false, 'the helper turned the free period off');
update public.app_settings set packs_free = true;

select tests.act_as('owner');
select is(pg_temp.paid_usable(), pg_temp.paid_out(), 'owner may use every paid pack that is out');
select ok(pg_temp.paid_usable() >= 22, 'that is every paid pack in the catalog');
select tests.act_as('reader');
select is(pg_temp.paid_usable(), pg_temp.paid_out(), 'so may a reader');
select tests.act_as('outsider');
select is(pg_temp.paid_usable(), pg_temp.paid_out(), 'and an outsider');
select tests.act_as('blocked');
select is(pg_temp.paid_usable(), pg_temp.paid_out(), 'and a blocked user');
select is((select count(*)::int from public.stickers s join public.sticker_packs p on p.id = s.pack_id
           where p.slug = 'milestones' and s.milestone_key is not null and s.sticker_usable), 0,
          'milestone stickers still need their milestone');
select tests.reset_role();
select is((select count(*)::int from public.sticker_packs p where p.slug in ('free-later', 'free-draft')
           and public.pack_usable(p)), 0, 'a pack not out yet and a draft stay unusable');

-- Packs are set to paid: only buyers keep a pack.
update public.app_settings set packs_free = false;
select tests.act_as_service();
select public.store_purchases_sync(tests.id('owner'), '[{"product_id": "me.pickld.pack.barkada", "transaction_id": "t1"}]');
select tests.act_as('owner');
select is((select array_agg(slug) from public.sticker_packs p where p.pack_usable and p.tier in ('premium', 'seasonal')),
          array['barkada'], 'once packs are paid the buyer keeps what they bought');
select tests.act_as('reader');
select is(pg_temp.paid_usable(), 0, 'and nobody else has paid packs');

select * from finish();
rollback;
