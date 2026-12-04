-- End-to-end encryption: placeholders fit the table rules, the app's bulk re-write
-- (upsert by id) works, and nobody else can overwrite encrypted rows.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000e1');
insert into public.expenses (id, amount, date, note) values ('00000000-0000-0000-0000-00000000ee01', 12.5, current_date, 'Rent');
insert into public.bills (id, name, amount, next_due) values ('00000000-0000-0000-0000-00000000ee02', 'Netflix', 10.99, current_date);
insert into public.savings_goals (id, name, target_amount) values ('00000000-0000-0000-0000-00000000ee03', 'Holiday', 900);

-- What the app writes when encryption is turned on (placeholders + sealed data).
insert into public.expenses (id, user_id, amount, date, note, enc)
  select id, user_id, 0.01, date, null, 'v1.aXY=.Y3Q=' from public.expenses where id = '00000000-0000-0000-0000-00000000ee01'
  on conflict (id) do update set amount = excluded.amount, note = excluded.note, enc = excluded.enc;
update public.bills set name = '•', amount = 0, note = null, enc = 'v1.aXY=.Y3Q=' where id = '00000000-0000-0000-0000-00000000ee02';
update public.savings_goals set name = '•', target_amount = 0.01, saved_amount = 0, enc = 'v1.aXY=.Y3Q=' where id = '00000000-0000-0000-0000-00000000ee03';
select t.ok((select amount = 0.01 and note is null and enc like 'v1.%' from public.expenses where id = '00000000-0000-0000-0000-00000000ee01'), 'expense stored encrypted with placeholders');
select t.ok((select count(*) = 1 from public.bills where enc is not null) and (select count(*) = 1 from public.savings_goals where enc is not null), 'bills and goals stored encrypted');
select t.fails($$update public.expenses set enc = 'plain text' where id = '00000000-0000-0000-0000-00000000ee01'$$, 'only sealed data goes in enc');
select t.fails($$update public.expenses set enc = 'v1.' || repeat('x', 20001) where id = '00000000-0000-0000-0000-00000000ee01'$$, 'enc has a size cap');

select t.as_user('00000000-0000-0000-0000-0000000000e2');
select t.ok((select count(*) = 0 from public.expenses), 'another account sees nothing');
select t.fails($$insert into public.expenses (id, amount, date, enc) values ('00000000-0000-0000-0000-00000000ee01', 0.01, current_date, 'v1.x.y')
  on conflict (id) do update set enc = excluded.enc$$, 'cannot overwrite someone else''s row by id');
reset role;
select t.ok((select enc = 'v1.aXY=.Y3Q=' from public.expenses where id = '00000000-0000-0000-0000-00000000ee01'), 'the owner''s row is unchanged');
\echo 'All encryption tests passed.'
