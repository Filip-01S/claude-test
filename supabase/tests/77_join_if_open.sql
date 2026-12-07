\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null
reset role;

update public.app_settings set open_signups = false;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010c1', 'late@example.com');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010c2', 'declined@example.com');
update public.profiles set rejected = true where id = '00000000-0000-0000-0000-0000000010c2';

set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000010c1');
select t.ok(not public.join_if_open(), 'closed: still waiting');

reset role;
update public.app_settings set open_signups = true;
set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000010c1');
select t.ok(public.join_if_open(), 'open: waiting account gets in');
select t.as_user('00000000-0000-0000-0000-0000000010c2');
select t.ok(not public.join_if_open(), 'open: declined account stays out');
reset role;
select t.ok((select rejected and not approved from public.profiles where id = '00000000-0000-0000-0000-0000000010c2'), 'declined account unchanged');

set role anon;
select t.fails($$select public.join_if_open()$$, 'anon cannot call it');
reset role;
\o
\echo Join-if-open tests passed.
