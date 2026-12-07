\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null
reset role;

update public.app_settings
   set paywall_enabled = true,
       trial_days = 7,
       payment_link = 'https://buy.stripe.com/test_secret_looking_link',
       plans = '{"plus": {"name": "Plus", "monthly_amount": 2.99, "yearly_amount": 29.99}, "pro": {"enabled": true, "name": "Pro", "monthly_amount": 5.99, "yearly_amount": null}}',
       feature_tiers = '{"forecast": "plus", "invoices": "pro", "themes": "pro"}',
       disabled_features = array['themes'];

set role anon;
select t.ok((public.public_pricing() ->> 'paywall')::boolean, 'anon can read pricing');
select t.ok(public.public_pricing() #>> '{plans,plus,name}' = 'Plus', 'plan name');
select t.ok((public.public_pricing() #>> '{plans,plus,monthly}')::numeric = 2.99, 'monthly price');
select t.ok(public.public_pricing() #> '{plans,pro,yearly}' = 'null'::jsonb, 'missing yearly price stays empty');
select t.ok(public.public_pricing() #>> '{features,invoices}' = 'pro', 'feature tier');
select t.ok(not (public.public_pricing() -> 'features') ? 'themes', 'switched-off feature left out');
select t.ok((public.public_pricing() ->> 'trial_days')::int = 7, 'trial length');
select t.ok(public.public_pricing()::text not like '%stripe.com%', 'payment link not exposed');
select t.fails($$select * from public.app_settings$$, 'anon still cannot read settings table');

reset role;
update public.app_settings set plans = jsonb_set(plans, '{pro}', (plans -> 'pro') - 'enabled');
set role anon;
select t.ok((public.public_pricing() #>> '{plans,pro,enabled}')::boolean, 'pro counts as enabled unless switched off');

reset role;
update public.app_settings set paywall_enabled = false, trial_days = 0, payment_link = null, disabled_features = '{}';
\o
\echo Public pricing tests passed.
