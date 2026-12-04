-- IOUs are private to each account.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'lender@example.com'), ('00000000-0000-0000-0000-0000000000a2', 'nosy@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000000a1', true);
select public.set_approval('00000000-0000-0000-0000-0000000000a2', true);
select t.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.ious (person, amount, direction, note) values ('Sam', 25, 'owed_to_me', 'Pizza');
insert into public.ious (person, amount, direction) values ('Ola', 10, 'i_owe');
select t.ok((select count(*) = 2 from public.ious), 'owner adds IOUs');
update public.ious set settled_on = current_date where person = 'Ola';
select t.ok((select settled_on is not null from public.ious where person = 'Ola'), 'owner settles an IOU');
select t.fails($$insert into public.ious (person, amount, direction) values ('X', -5, 'i_owe')$$, 'amount must be positive');
select t.fails($$insert into public.ious (person, amount, direction) values ('X', 5, 'sideways')$$, 'direction is checked');
select t.fails($$insert into public.ious (person, amount, direction) values ('', 5, 'i_owe')$$, 'person needed');

select t.as_user('00000000-0000-0000-0000-0000000000a2');
select t.ok((select count(*) = 0 from public.ious), 'another account sees nothing');
update public.ious set amount = 1;
delete from public.ious;
select t.fails($$insert into public.ious (user_id, person, amount, direction) values ('00000000-0000-0000-0000-0000000000a1', 'Spam', 1, 'i_owe')$$, 'cannot add IOUs to someone else');
reset role;
select t.ok((select count(*) = 2 and sum(amount) = 35 from public.ious), 'the other account changed nothing');
set role anon;
select t.fails('select * from public.ious', 'logged out: read IOUs');
reset role;
\echo 'All IOU tests passed.'
