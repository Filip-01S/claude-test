-- Receipt photos: each person's own folder only, and only with the feature.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000007c1', 'rc1@example.com'),
  ('00000000-0000-0000-0000-0000000007c2', 'rc2@example.com'),
  ('00000000-0000-0000-0000-0000000007c3', 'rc3@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000007c1', true);
select public.set_approval('00000000-0000-0000-0000-0000000007c2', true);
select public.admin_update_premium('{"paywall": false}');

select t.as_user('00000000-0000-0000-0000-0000000007c1');
insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000007c1/a.jpg');
select t.ok((select count(*) = 1 from storage.objects), 'user adds a receipt to their own folder');
select t.fails($$insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000007c2/x.jpg')$$, 'user: add to someone else''s folder');
select t.fails($$insert into public.expenses (amount, receipt) values (1, '../../etc/passwd')$$, 'receipt names are checked');
insert into public.expenses (amount, receipt) values (4.5, '00000000-0000-0000-0000-0000000007c1/a.jpg');

select t.as_user('00000000-0000-0000-0000-0000000007c2');
select t.ok((select count(*) = 0 from storage.objects), 'another user can''t see the receipt');
delete from storage.objects;
update storage.objects set name = '00000000-0000-0000-0000-0000000007c2/a.jpg';

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select t.ok((select count(*) = 0 from storage.objects), 'admins can''t see users'' receipts');

select t.as_user('00000000-0000-0000-0000-0000000007c3');
select t.fails($$insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000007c3/a.jpg')$$, 'pending account: add a receipt');

-- Paywall on: receipts need Plus.
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_update_premium('{"paywall": true, "bypass": false, "feature_tiers": {"receipts": "plus"}}');
select t.as_user('00000000-0000-0000-0000-0000000007c2');
select t.fails($$insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000007c2/b.jpg')$$, 'free user: add a receipt behind the paywall');
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_set_premium('00000000-0000-0000-0000-0000000007c2', 30, false, 'plus');
select t.as_user('00000000-0000-0000-0000-0000000007c2');
insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000007c2/b.jpg');
select t.ok((select count(*) = 1 from storage.objects), 'Plus user adds a receipt');
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_set_disabled_features(array['receipts']);
select t.as_user('00000000-0000-0000-0000-0000000007c2');
select t.fails($$insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000007c2/c.jpg')$$, 'feature switched off: add a receipt');
delete from storage.objects;
select t.ok((select count(*) = 0 from storage.objects), 'user can still remove their receipts');

select t.as_user('00000000-0000-0000-0000-0000000007c1');
select t.ok((select count(*) = 1 from storage.objects), 'first user''s receipt untouched');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_set_disabled_features(array[]::text[]);
select public.admin_update_premium('{"paywall": false}');
reset role;
\o
\echo 'All receipt tests passed.'
