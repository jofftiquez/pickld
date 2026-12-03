-- 0192 — pickld.me/changelog is a marketing page (what changed in each update), and pickld.me/<username> shares
-- its namespace (C-2, 0016), so changelog is a reserved username too. Additive only.
insert into public.reserved_usernames (name) values ('changelog') on conflict do nothing;
