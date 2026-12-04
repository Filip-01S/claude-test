-- Security tests for the schema and migrations. Run with scripts/test-sql.sh.
-- Every line either passes or stops the run with "FAILED: …".
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

-- People who sign up after the migrations
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'asker@example.com', '{"signup":"app","name":"Asker","terms_version":"2026-12-04"}');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'temp@example.com');
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'g@example.com', '{"provider":"google"}', '{"full_name":"Google Person"}');

select t.ok((select is_admin and approved from public.profiles where email = 'owner@example.com'), 'first account is the approved admin');
select t.ok((select not approved and not is_admin from public.profiles where email = 'asker@example.com'), 'new sign-up waits for approval');
select t.ok((select requested_via_app and not must_set_password from public.profiles where email = 'asker@example.com'), 'app sign-up keeps its own password');
select t.ok((select must_set_password from public.profiles where email = 'temp@example.com'), 'dashboard-created account must choose a password');
select t.ok((select terms_version = '2026-12-04' and age_confirmed and terms_accepted_at is not null from public.profiles where email = 'asker@example.com'), 'terms accepted on the sign-up form are recorded');
select t.ok((select terms_version is null and not age_confirmed from public.profiles where email = 'temp@example.com'), 'no terms recorded when none were accepted');

-- ---------------------------------------------------------------- anon
set role anon;
select t.fails('select * from public.profiles', 'logged out: read profiles');
select t.fails('select * from public.expenses', 'logged out: read expenses');
select t.fails('select * from public.messages', 'logged out: read messages');
select t.fails($$insert into public.messages (kind, body) values ('other', 'hi')$$, 'logged out: send a message');
select t.fails('select public.admin_list_users()', 'logged out: admin list');
select t.fails($$select public.delete_my_account('owner@example.com')$$, 'logged out: delete an account');
reset role;

set role authenticated;

-- ---------------------------------------------------------------- owner's data stays private
select t.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.expenses (amount, note) values (9.99, 'owner secret');
select t.ok((select count(*) = 1 from public.expenses), 'owner sees their own spending');

-- ---------------------------------------------------------------- pending account
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok(not public.is_approved(), 'pending account is not approved');
select t.ok((select count(*) = 0 from public.expenses), 'pending account sees no spending');
select t.ok((select count(*) = 1 from public.profiles), 'pending account sees only its own profile');
select t.fails('insert into public.expenses (amount) values (1)', 'pending account: add spending');
select t.fails($$update public.profiles set approved = true where id = auth.uid()$$, 'pending account: approve itself by update');
select t.fails($$select public.set_approval('00000000-0000-0000-0000-0000000000b1', true)$$, 'pending account: approve itself by function');
select t.fails($$insert into public.profiles (id, is_admin, approved) values (auth.uid(), true, true)$$, 'pending account: insert an admin profile');
-- …but can always write to the owner (complaints must be possible before approval)
insert into public.messages (kind, body) values ('complaint', 'Why is my account still waiting?');
select t.ok((select count(*) = 1 from public.messages), 'pending account can send and see its own message');
select t.fails($$insert into public.messages (kind, body, status) values ('other', 'x', 'resolved')$$, 'user: set message status');
select t.fails($$insert into public.messages (kind, body, user_id) values ('other', 'x', '00000000-0000-0000-0000-00000000000a')$$, 'user: send as someone else');
select t.fails($$update public.messages set status = 'resolved'$$, 'user: change a message');
select t.fails($$insert into public.messages (kind, body) values ('spam', 'x')$$, 'user: unknown message kind');

-- ---------------------------------------------------------------- admin needs two-factor
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal1');
select t.ok(not public.is_admin(), 'admin without two-factor is not treated as admin');
select t.fails($$select public.set_approval('00000000-0000-0000-0000-0000000000b1', true)$$, 'admin without two-factor: approve');
select t.fails('select * from public.admin_list_users()', 'admin without two-factor: list accounts');
select t.ok((select count(*) = 1 from public.profiles), 'admin without two-factor sees only own profile');
select t.ok((select count(*) = 0 from public.messages), 'admin without two-factor sees no messages');

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select t.ok(public.is_admin(), 'admin with two-factor is admin');
select public.set_approval('00000000-0000-0000-0000-0000000000b1', true);
select t.ok((select count(*) = 4 from public.admin_list_users()), 'admin with two-factor lists every account');
select t.ok((select count(*) = 1 from public.messages), 'admin sees messages sent to them');
select public.admin_update_message((select id from public.messages limit 1), 'acknowledged', 'Approved now – sorry for the wait.');
select t.ok((select status = 'acknowledged' and acknowledged_at is not null and reply like 'Approved%' from public.messages), 'admin acknowledges and replies');
select t.fails($$select public.admin_update_message((select id from public.messages limit 1), 'bogus')$$, 'admin: unknown status');
select t.fails($$select public.set_approval('00000000-0000-0000-0000-00000000000a', false)$$, 'admin: revoke own access');
select t.ok((select count(*) = 1 from public.expenses), 'admin still sees only their own spending');

-- ---------------------------------------------------------------- approved user
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok(public.is_approved(), 'approved account is approved');
insert into public.expenses (amount, note) values (5, 'asker coffee');
select t.ok((select count(*) = 1 and min(note) = 'asker coffee' from public.expenses), 'approved user sees only their own spending');
update public.expenses set amount = 0 where note = 'owner secret';
select t.ok((select reply like 'Approved%' from public.messages), 'user sees the admin''s reply');
select t.fails($$select public.admin_update_message((select id from public.messages limit 1), 'resolved')$$, 'non-admin: resolve a message');
select t.fails($$select public.set_admin(auth.uid(), true)$$, 'non-admin: make self admin');
select t.ok((select count(*) = 0 from public.admin_audit), 'non-admin sees no activity log');
select public.accept_terms('2027-01');
select t.ok((select terms_version = '2027-01' from public.profiles), 'user accepts new terms');
select t.fails($$select public.accept_terms('')$$, 'empty terms version');

-- rate limit: 10 a day
do $$ begin for i in 1..9 loop insert into public.messages (kind, body) values ('feedback', 'msg ' || i); end loop; end $$;
select t.fails($$insert into public.messages (kind, body) values ('feedback', 'one too many')$$, 'more than 10 messages in a day');

reset role;
select t.ok((select amount = 9.99 from public.expenses where note = 'owner secret'), 'owner''s row was not changed by another user');
set role authenticated;

-- ---------------------------------------------------------------- deleting your own account
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.fails($$select public.delete_my_account('wrong@example.com')$$, 'delete own account with wrong email');
select public.delete_my_account('  ASKER@example.com ');
reset role;
select t.ok((select count(*) = 0 from auth.users where email = 'asker@example.com'), 'deleted user''s sign-in is gone');
select t.ok((select count(*) = 0 from public.profiles where email = 'asker@example.com'), 'deleted user''s profile is gone');
select t.ok((select count(*) = 0 from public.expenses where note = 'asker coffee'), 'deleted user''s spending is gone');
select t.ok((select count(*) = 0 from public.messages), 'deleted user''s messages are gone');
select t.ok((select count(*) = 1 from public.expenses where note = 'owner secret'), 'owner''s data untouched');
set role authenticated;

select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select t.fails($$select public.delete_my_account('owner@example.com')$$, 'only admin deletes own account');
select t.ok((select count(*) >= 1 from public.admin_audit where action = 'deleted own account'), 'self-deletion is in the activity log');
select t.fails($$insert into public.admin_audit (action) values ('fake')$$, 'admin writes to the log directly');

-- admin deletes another account
select public.delete_account('00000000-0000-0000-0000-0000000000c1', 'temp@example.com');
select t.ok((select count(*) = 2 from public.admin_list_users()), 'admin deleted an account');
reset role;

\echo 'All security tests passed.'
