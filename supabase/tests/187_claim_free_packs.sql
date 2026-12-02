-- 0187: while app_settings.packs_free is on, a signed-in user claims a paid pack on sale for free and keeps it.
-- Nothing is usable before claiming, only that user gets the pack, packs not on sale can't be claimed, and store
-- syncs and the end of the giveaway leave claimed packs alone.
begin;
\ir _helpers.psql
select plan(17);

select tests.world();
select tests.create_user('waiting');
update public.profiles set status = 'waiting' where id = tests.id('waiting');

-- A pack not out yet, one whose sale ended, and a draft.
insert into public.sticker_packs (id, slug, name, tier, store_product_id, sort, description, available_from, available_to, status) values
  ('00000000-0000-0000-0000-00000000f001', 'claim-later', 'Later', 'premium', 'me.pickld.pack.claim_later', 997, 'Later.', now() + interval '1 day', null, 'published'),
  ('00000000-0000-0000-0000-00000000f002', 'claim-ended', 'Ended', 'seasonal', 'me.pickld.pack.claim_ended', 998, 'Ended.', null, now() - interval '1 day', 'published'),
  ('00000000-0000-0000-0000-00000000f003', 'claim-draft', 'Draft', 'premium', 'me.pickld.pack.claim_draft', 999, 'Draft.', null, null, 'draft');

create function pg_temp.pack(p_slug text) returns uuid language sql as $$
  select id from public.sticker_packs where slug = p_slug
$$;
create function pg_temp.paid_usable() returns text[] language sql as $$
  select coalesce(array_agg(p.slug order by p.sort), '{}') from public.sticker_packs p
  where p.pack_usable and p.tier in ('premium', 'seasonal')
$$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

select is((select packs_free from public.app_settings), false, 'the helper turned the giveaway off');
select tests.act_as('owner');
select is(public.claim_free_pack(pg_temp.pack('barkada')), false, 'with the giveaway off nothing can be claimed');

select tests.reset_role();
update public.app_settings set packs_free = true;

select tests.act_as('owner');
select is(pg_temp.paid_usable(), '{}'::text[], 'the giveaway alone makes no paid pack usable');
select is(public.claim_free_pack(pg_temp.pack('barkada')), true, 'owner claims Barkada');
select is(pg_temp.paid_usable(), array['barkada'], 'and may use it, and only it');
select is((select source::text from public.owned_packs where user_id = tests.id('owner') and pack_id = pg_temp.pack('barkada')),
          'free', 'the claim is an owned pack with source free');
select is(public.claim_free_pack(pg_temp.pack('barkada')), true, 'claiming it again is harmless');

select tests.act_as('reader');
select is(pg_temp.paid_usable(), '{}'::text[], 'a reader doesn''t get the owner''s pack');
select tests.act_as('blocked');
select is(public.claim_free_pack(pg_temp.pack('christmas-2026')), true, 'a blocked user claims a pack of their own');
select tests.act_as('outsider');
select is((select count(*)::int from public.owned_packs), 0, 'an outsider sees nobody else''s packs');
select is(public.claim_free_pack(pg_temp.pack('claim-later'))::text || public.claim_free_pack(pg_temp.pack('claim-ended'))::text
          || public.claim_free_pack(pg_temp.pack('claim-draft'))::text || public.claim_free_pack(pg_temp.pack('everyday'))::text
          || public.claim_free_pack(pg_temp.pack('milestones'))::text,
          'falsefalsefalsefalsefalse', 'packs not on sale, drafts, free and earned packs can''t be claimed');
select is((select count(*)::int from public.owned_packs), 0, 'and nothing was written for them');
select tests.act_as('waiting');
select is(public.claim_free_pack(pg_temp.pack('barkada')), false, 'a waiting account can''t claim');
select tests.act_as_anon();
select throws_ok($$ select public.claim_free_pack('00000000-0000-0000-0000-00000000f001') $$, '42501', null,
                 'signed-out visitors can''t call it');

-- A store sync that lists no purchases, then the end of the giveaway.
select tests.act_as_service();
select public.store_purchases_sync(tests.id('owner'), '[]');
select tests.reset_role();
update public.app_settings set packs_free = false;
select tests.act_as('owner');
select is(pg_temp.paid_usable(), array['barkada'], 'a store sync and the end of the giveaway keep the claimed pack');
select is(public.claim_free_pack(pg_temp.pack('pinoy-life')), false, 'after the giveaway Get goes through the store again');
select tests.act_as_service();
select is(public.store_purchases_sync(tests.id('owner'), '[{"product_id": "me.pickld.pack.barkada", "transaction_id": "t1"}]') -> 'granted',
          '[]'::jsonb, 'buying a claimed pack later grants nothing new');

select * from finish();
rollback;
