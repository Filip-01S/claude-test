-- Plans (Plus / Pro), Premium settings, feature switches and announcements: admins only.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000007a1', 'tier@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000007a1', true);

select t.as_user('00000000-0000-0000-0000-0000000007a1');
select t.ok((select jsonb_typeof(plans) = 'object' and jsonb_typeof(feature_tiers) = 'object' from public.app_settings), 'signed-in users can read plans and feature tiers');
select t.fails($$update public.profiles set premium_tier = 'pro' where id = auth.uid()$$, 'user: give themselves Pro');
select t.fails($$select public.admin_update_premium('{"paywall": false}')$$, 'user: change Premium settings');
select t.fails($$select public.admin_set_disabled_features(array['invoices'])$$, 'user: switch features off');
select t.fails($$select public.admin_set_announcement('Hello')$$, 'user: post an announcement');
select t.fails($$select public.admin_set_tier(auth.uid(), 'pro')$$, 'user: change their own plan');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal1');
select t.fails($$select public.admin_update_premium('{"paywall": true}')$$, 'admin without two-factor: change Premium settings');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_update_premium('{"paywall": true, "bypass": false, "feature_tiers": {"forecast": "plus", "invoices": "pro"}, "trial_days": 7, "nudge_days": 0,
  "plans": {"plus": {"name": "Plus", "monthly_amount": 2.99, "yearly_amount": 29.99, "monthly_price": "price_abc", "yearly_price": ""},
            "pro": {"enabled": true, "name": "Pro", "monthly_amount": 5.99, "yearly_amount": 59.99, "monthly_price": null, "yearly_price": null}}}');
select t.ok((select paywall_enabled and not admin_bypass and trial_days = 7 and nudge_days = 0 and feature_tiers = '{"forecast": "plus", "invoices": "pro"}'
  and premium_features @> array['forecast', 'invoices'] and cardinality(premium_features) = 2 and plans -> 'plus' ->> 'monthly_price' = 'price_abc' from public.app_settings), 'admin saves plans, tiers, trial and reminders');
select t.fails($$select public.admin_update_premium('{"feature_tiers": {"forecast": "gold"}}')$$, 'feature tier must be plus or pro');
select t.fails($$select public.admin_update_premium('{"trial_days": 400}')$$, 'trial is at most 60 days');
select t.fails($$select public.admin_update_premium('{"plans": {"plus": {"name": "", "monthly_amount": 1}, "pro": {"name": "Pro"}}}')$$, 'plan needs a name');
select t.fails($$select public.admin_update_premium('{"plans": {"plus": {"name": "Plus", "monthly_price": "sk_live_x"}, "pro": {"name": "Pro"}}}')$$, 'price id must be a price_ id');
select t.fails($$select public.admin_update_premium('{"pay_link": "https://evil.example.com"}')$$, 'payment link must still be a Stripe link');

select public.admin_set_premium('00000000-0000-0000-0000-0000000007a1', 30, false, 'pro');
select t.ok((select premium_tier = 'pro' and premium_source = 'admin' from public.profiles where email = 'tier@example.com'), 'admin gives 30 days of Pro');
select public.admin_set_tier('00000000-0000-0000-0000-0000000007a1', 'plus');
select t.ok((select premium_tier = 'plus' from public.profiles where email = 'tier@example.com'), 'admin changes the plan');
select t.fails($$select public.admin_set_premium('00000000-0000-0000-0000-0000000007a1', 30, false, 'gold')$$, 'plan must be plus or pro');
select t.ok((select premium_tier = 'plus' from public.admin_list_users() where email = 'tier@example.com'), 'account list shows the plan');
select public.admin_set_premium('00000000-0000-0000-0000-0000000007a1');
select t.ok((select premium_tier is null and premium_source is null from public.profiles where email = 'tier@example.com'), 'admin removes Premium and its plan');

select public.admin_set_disabled_features(array['ious', 'tax']);
select t.ok((select disabled_features = array['ious', 'tax'] from public.app_settings), 'admin switches features off');
select t.fails($$select public.admin_set_disabled_features(array['DROP TABLE'])$$, 'feature names are checked');

select public.admin_set_announcement('Maintenance tonight', 'Prace serwisowe dziś', 'warn', 'https://example.com/status');
select t.ok((select announcement ->> 'text' = 'Maintenance tonight' and announcement ->> 'tone' = 'warn' and announcement ->> 'text_pl' = 'Prace serwisowe dziś' from public.app_settings), 'admin posts an announcement');
select t.fails($$select public.admin_set_announcement('Hi', null, 'info', 'javascript:alert(1)')$$, 'announcement links must be https');
select t.fails($$select public.admin_set_announcement(repeat('x', 300))$$, 'announcement length is limited');
select public.admin_set_announcement('');
select t.ok((select announcement is null from public.app_settings), 'admin removes the announcement');

reset role;
-- Put the shared settings back for any later test files.
update public.app_settings set paywall_enabled = false, admin_bypass = true, disabled_features = '{}', trial_days = 0, nudge_days = 7;
\echo 'All plan and admin-settings tests passed.'
