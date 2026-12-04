-- Invoices are private to their owner, like every other table.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'freelancer@example.com'), ('00000000-0000-0000-0000-0000000000f2', 'other@example.com');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000a', 'aal2');
select public.set_approval('00000000-0000-0000-0000-0000000000f1', true);
select public.set_approval('00000000-0000-0000-0000-0000000000f2', true);

select t.as_user('00000000-0000-0000-0000-0000000000f1');
insert into public.invoices (number, client_name, due_date, items) values ('INV-001', 'Acme Ltd', current_date + 30, '[{"description":"Design","qty":2,"unit":250}]');
select t.ok((select count(*) = 1 from public.invoices), 'owner sees their invoice');
select t.fails($$insert into public.invoices (number, client_name, due_date) values ('INV-001', 'Again', current_date)$$, 'invoice numbers are unique per account');
select t.fails($$insert into public.invoices (number, client_name, due_date, status) values ('INV-002', 'X', current_date, 'stolen')$$, 'unknown status refused');

select t.as_user('00000000-0000-0000-0000-0000000000f2');
select t.ok((select count(*) = 0 from public.invoices), 'another account sees no invoices');
update public.invoices set client_name = 'hacked';
delete from public.invoices;
insert into public.invoices (number, client_name, due_date) values ('INV-001', 'Their own', current_date + 14);
select t.ok((select count(*) = 1 and min(client_name) = 'Their own' from public.invoices), 'same number allowed for a different account');
select t.fails($$insert into public.invoices (number, client_name, due_date, user_id) values ('X', 'X', current_date, '00000000-0000-0000-0000-0000000000f1')$$, 'cannot create an invoice for someone else');
reset role;
select t.ok((select client_name = 'Acme Ltd' from public.invoices where user_id = '00000000-0000-0000-0000-0000000000f1'), 'the other account could not change or delete it');

set role anon;
select t.fails('select * from public.invoices', 'logged out: read invoices');
reset role;
\echo 'All invoice tests passed.'
