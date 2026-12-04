-- Premium: only admins (with two-factor) or the Stripe webhook can grant it.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'payer@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000000e1', true);

select t.as_user('00000000-0000-0000-0000-0000000000e1');
select t.ok(not public.is_premium(), 'new account is not premium');
select t.ok((select count(*) = 1 from public.app_settings), 'signed-in users can read the paywall settings');
select t.fails($$update public.profiles set premium_until = now() + interval '1 year' where id = auth.uid()$$, 'user: give themselves premium');
select t.fails($$select public.admin_set_premium(auth.uid(), 365)$$, 'user: admin_set_premium on themselves');
select t.fails($$select public.admin_update_settings(false, true, array['x'], '£0', null, null)$$, 'user: change the paywall');
select t.fails($$update public.app_settings set paywall_enabled = false$$, 'user: update settings directly');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal1');
select t.fails($$select public.admin_set_premium('00000000-0000-0000-0000-0000000000e1', 30)$$, 'admin without two-factor: give premium');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select t.ok(public.is_premium(), 'admin is premium while bypass is on');
select public.admin_set_premium('00000000-0000-0000-0000-0000000000e1', 30);
select t.ok((select premium_source = 'admin' and premium_until > now() + interval '29 days' from public.profiles where email = 'payer@example.com'), 'admin gives 30 days');
select public.admin_update_settings(true, false, array['forecast', 'debt'], '£2.99/month', 'https://buy.stripe.com/test_abc', 'https://billing.stripe.com/p/login/test');
select t.ok((select paywall_enabled and not admin_bypass and premium_features = array['forecast', 'debt'] from public.app_settings), 'admin updates settings');
select t.ok(not public.is_premium(), 'admin is not premium once bypass is off');
select t.fails($$select public.admin_update_settings(true, true, null, '£2.99', 'https://evil.example.com/pay', null)$$, 'payment link must be a Stripe link');
select t.ok((select count(*) = 3 from public.admin_list_users() where premium_until is null or premium_until is not null), 'account list includes premium columns');

select t.as_user('00000000-0000-0000-0000-0000000000e1');
select t.ok(public.is_premium(), 'given premium is active');
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_set_premium('00000000-0000-0000-0000-0000000000e1', null, false);
select t.as_user('00000000-0000-0000-0000-0000000000e1');
select t.ok(not public.is_premium(), 'removed premium is gone');
reset role;

set role anon;
select t.fails('select * from public.app_settings', 'logged out: read settings');
reset role;
\echo 'All premium tests passed.'
