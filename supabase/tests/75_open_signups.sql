-- Open sign-ups: new accounts approved straight away while the switch is on.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null
reset role;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010b1', 'waiting@example.com');
select t.ok((select not approved from public.profiles where id = '00000000-0000-0000-0000-0000000010b1'), 'closed: new account waits for approval');

set role anon;
select t.ok(not public.signups_open(), 'sign-up page sees sign-ups closed');

set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000010b1');
select t.fails($$select public.admin_set_open_signups(true)$$, 'user: open sign-ups');
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.fails($$select public.admin_set_open_signups(true)$$, 'admin without two-factor: open sign-ups');
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000010b1', false);
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010b2', 'queued@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select t.ok(public.admin_set_open_signups(true) >= 1, 'opening lets in everyone waiting');
reset role;
select t.ok((select approved from public.profiles where id = '00000000-0000-0000-0000-0000000010b2'), 'waiting account approved');
select t.ok((select not approved and rejected from public.profiles where id = '00000000-0000-0000-0000-0000000010b1'), 'declined account stays declined');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010b3', 'new@example.com');
select t.ok((select approved and approved_at is not null from public.profiles where id = '00000000-0000-0000-0000-0000000010b3'), 'open: new account approved at once');
set role anon;
select t.ok(public.signups_open(), 'sign-up page sees sign-ups open');

reset role;
update public.app_settings set open_signups = false;
\o
\echo Open sign-up tests passed.
