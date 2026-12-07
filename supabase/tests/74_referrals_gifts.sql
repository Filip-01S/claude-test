-- Referrals and gift codes.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null
grant usage on schema public to service_role;
reset role;
grant usage on schema t to service_role;
grant execute on all functions in schema t to service_role;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000009a1', 'inviter@example.com'),
  ('00000000-0000-0000-0000-0000000009a2', 'friend@example.com'),
  ('00000000-0000-0000-0000-0000000009a3', 'payer@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000009a1', true);
select public.set_approval('00000000-0000-0000-0000-0000000009a2', true);
select public.set_approval('00000000-0000-0000-0000-0000000009a3', true);
select public.admin_set_growth(30, true);

select t.as_user('00000000-0000-0000-0000-0000000009a1');
create temp table rc as select public.my_referral_code() c;
grant select on rc to authenticated, service_role;
select t.ok((select c ~ '^[A-HJ-NP-Z2-9]{8}$' and c = public.my_referral_code() from rc), 'invite code: 8 characters, stays the same');
select t.ok(not public.claim_referral((select c from rc)), 'can''t refer yourself');
select t.fails($$select public.reward_referral(auth.uid())$$, 'user: hand out referral rewards');
select t.fails($$select public.create_gift('cs_x', auth.uid(), 'pro', 12, 0)$$, 'user: make a gift code without paying');
select t.fails($$insert into public.gifts (code, tier, months) values ('FREEPROCODE1', 'pro', 12)$$, 'user: insert a gift directly');

select t.as_user('00000000-0000-0000-0000-0000000009a2');
select t.ok(public.claim_referral(lower((select c from rc))), 'friend claims the invite');
select t.ok(not public.claim_referral((select c from rc)), 'only once');
select t.ok((select count(*) = 1 from public.referrals), 'friend sees their own referral');

select t.as_user('00000000-0000-0000-0000-0000000009a3');
select t.ok((select count(*) = 0 from public.referrals), 'others can''t see referrals');

-- The friend starts paying: the webhook (service role) rewards the inviter once.
reset role;
set role service_role;
select t.ok((select public.reward_referral('00000000-0000-0000-0000-0000000009a2') ->> 'reward' = 'days'), 'inviter rewarded with free days');
select t.ok(public.reward_referral('00000000-0000-0000-0000-0000000009a2') is null, 'reward given only once');
reset role;
select t.ok((select premium_source = 'referral' and premium_tier = 'plus' and premium_until > now() + interval '29 days' from public.profiles where id = '00000000-0000-0000-0000-0000000009a1'), 'inviter gets a month of Plus');

-- Gifts: paid through Stripe, redeemed by someone else, once.
set role service_role;
create temp table g as select public.create_gift('cs_test_1', '00000000-0000-0000-0000-0000000009a3', 'pro', 3, 17.97) c;
select t.ok((select public.create_gift('cs_test_1', '00000000-0000-0000-0000-0000000009a3', 'pro', 3, 17.97) = c from g), 'same checkout session → same code');
grant select on g to authenticated;
reset role;
set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000009a3');
select t.ok((select count(*) = 1 from public.gifts), 'buyer sees their gift code');
select t.as_user('00000000-0000-0000-0000-0000000009a1');
select t.ok((select count(*) = 0 from public.gifts), 'others can''t see gift codes');
select t.fails($$select public.redeem_gift('NOTAREALCODE')$$, 'wrong gift code');
select public.redeem_gift(lower((select c from g)));
select t.ok((select premium_source = 'gift' and premium_tier = 'pro' and premium_until > now() + interval '3 months' from public.profiles where id = auth.uid()), 'gift redeemed: Pro, on top of the referral month');
select t.as_user('00000000-0000-0000-0000-0000000009a2');
select t.fails($$select public.redeem_gift((select c from g))$$, 'gift codes work once');

select t.as_user('00000000-0000-0000-0000-0000000009a2');
select t.fails($$select public.admin_set_growth(365, true)$$, 'user: change referral reward');

reset role;
\o
\echo 'All referral and gift tests passed.'
