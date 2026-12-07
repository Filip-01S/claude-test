\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null
reset role;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000010d1', 'welcome@example.com');
select t.ok((select welcome_sent_at is null from public.profiles where id = '00000000-0000-0000-0000-0000000010d1'), 'new account has no welcome yet');

set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000010d1');
select t.ok((select welcome_sent_at is null from public.profiles where id = auth.uid()), 'user can read their own welcome status');
select t.fails($$update public.profiles set welcome_sent_at = null where id = auth.uid()$$, 'user cannot reset welcome status');
reset role;
\o
\echo Welcome email tests passed.
