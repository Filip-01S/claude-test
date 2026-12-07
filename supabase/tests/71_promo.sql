-- Promotion codes setting and plans for the new features (migration 012).
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000007b1', 'promo@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000007b1', true);

select t.as_user('00000000-0000-0000-0000-0000000007b1');
select t.ok((select promo_codes = false from public.app_settings), 'promotion codes are off by default');
select t.fails($$select public.admin_update_premium('{"promo_codes": true}')$$, 'user: turn on promotion codes');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.admin_update_premium('{"promo_codes": true}');
select t.ok((select promo_codes from public.app_settings), 'admin turns on promotion codes');
select public.admin_update_premium('{"nudge_days": 5}');
select t.ok((select promo_codes and nudge_days = 5 from public.app_settings), 'other saves keep the promotion-code setting');
select public.admin_update_premium('{"promo_codes": false}');
select t.ok((select not promo_codes from public.app_settings), 'admin turns promotion codes off');
select t.ok((select defaults_version >= 12 from public.app_settings), 'new feature plans applied once');

reset role;
\o
\echo 'All promotion-code tests passed.'
