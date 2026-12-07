-- Shared household: only members see it, only what's shared, and Pro covers everyone in it.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000008a1', 'ann@example.com'),
  ('00000000-0000-0000-0000-0000000008a2', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000008a3', 'cat@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000008a1', true);
select public.set_approval('00000000-0000-0000-0000-0000000008a2', true);
select public.set_approval('00000000-0000-0000-0000-0000000008a3', true);
select public.admin_update_premium('{"paywall": true, "bypass": false, "feature_tiers": {"household": "pro", "forecast": "plus", "invoices": "pro"}}');

-- Ann (free) can't start a household; with Pro she can.
select t.as_user('00000000-0000-0000-0000-0000000008a1');
select t.fails($$select public.household_create('Flat 4', 'Ann')$$, 'free user: start a household');
select t.fails($$insert into public.households (name) values ('Sneaky')$$, 'user: create a household directly');
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_set_premium('00000000-0000-0000-0000-0000000008a1', 30, false, 'pro');
select t.as_user('00000000-0000-0000-0000-0000000008a1');
select public.household_create('Flat 4', 'Ann');
select t.ok((select count(*) = 1 from public.household_members where role = 'owner'), 'Pro user starts a household as its owner');
select t.fails($$select public.household_create('Second', 'Ann')$$, 'one household per person');
create temp table code as select public.household_invite() c;
grant select on code to authenticated;
select t.ok((select c ~ '^[A-HJ-NP-Z2-9]{10}$' from code), 'invite code: 10 easy-to-read characters');

-- Ben joins with the code; it's single use.
select t.as_user('00000000-0000-0000-0000-0000000008a2');
select t.ok((select count(*) = 0 from public.households), 'not a member: household invisible');
select t.fails($$select public.household_join('WRONGCODE1', 'Ben')$$, 'wrong invite code');
select public.household_join((select lower(c) from code), 'Ben');
select t.ok((select count(*) = 2 from public.household_members), 'member sees both members');
select t.ok(public.is_premium() and public.has_feature('invoices') and public.my_household_plan() = 'pro', 'family plan: Ann''s Pro covers Ben');
select t.fails($$select public.household_invite()$$, 'member: make invite codes');
select t.fails($$update public.household_members set role = 'owner' where user_id = auth.uid()$$, 'member: make themselves owner');
insert into public.household_entries (household_id, paid_by, shared_with, amount, note)
  values (public.my_household(), auth.uid(), array['00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-0000000008a2']::uuid[], 60, 'Big shop');
select t.fails($$insert into public.household_entries (household_id, paid_by, shared_with, amount)
  values (public.my_household(), auth.uid(), array['00000000-0000-0000-0000-0000000008a3']::uuid[], 5)$$, 'split with someone outside the household');

select t.as_user('00000000-0000-0000-0000-0000000008a3');
select t.fails($$select public.household_join((select c from code), 'Cat')$$, 'used invite code');
select t.ok((select count(*) = 0 from public.household_entries) and (select count(*) = 0 from public.household_members), 'outsider sees no shared entries or members');
select t.fails($$insert into public.household_entries (household_id, paid_by, shared_with, amount)
  values ((select id from public.households limit 1), auth.uid(), array[auth.uid()], 5)$$, 'outsider: add to a household');
select t.ok(not public.is_premium(), 'outsider: not covered by the family plan');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select t.ok((select count(*) = 0 from public.household_entries) and (select count(*) = 0 from public.households), 'admin can''t see households or shared entries');

-- Ann leaves: Ben becomes owner; Ann's Pro no longer covers him.
select t.as_user('00000000-0000-0000-0000-0000000008a1');
select t.ok((select count(*) = 1 from public.household_entries), 'members see the shared entry');
select public.household_leave();
select t.as_user('00000000-0000-0000-0000-0000000008a2');
select t.ok((select role = 'owner' from public.household_members where user_id = auth.uid()), 'ownership passes on when the owner leaves');
select t.ok(not public.is_premium(), 'family plan ends when the Pro member leaves');
select public.household_leave();
reset role;
select t.ok((select count(*) = 0 from public.households), 'empty household is removed');
\o
\echo 'All household tests passed.'
