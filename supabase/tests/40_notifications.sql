-- Push subscriptions and scheduled reminders are private to each account.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;
\o /dev/null

set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f1');
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example.com/abc', 'key', 'auth');
insert into public.scheduled_notifications (send_at, title, body, tag, url) values (now() + interval '1 day', 'Bill due', 'Rent tomorrow', 'bill:1', '#bills');
select t.ok((select count(*) = 1 from public.scheduled_notifications), 'owner schedules a reminder');
select t.fails($$insert into public.scheduled_notifications (send_at, title, body, tag, url) values (now(), 'x', 'y', 'evil', 'https://evil.example.com')$$, 'reminder links must stay inside the app');
select t.fails($$insert into public.push_subscriptions (endpoint, p256dh, auth) values ('http://insecure.example.com', 'k', 'a')$$, 'push endpoint must be https');

select t.as_user('00000000-0000-0000-0000-0000000000f2');
select t.ok((select count(*) = 0 from public.scheduled_notifications) and (select count(*) = 0 from public.push_subscriptions), 'another account sees nothing');
delete from public.push_subscriptions;
select t.fails($$insert into public.scheduled_notifications (user_id, send_at, title, body, tag) values ('00000000-0000-0000-0000-0000000000f1', now(), 'spam', 'spam', 'spam')$$, 'cannot schedule for someone else');
reset role;
select t.ok((select count(*) = 1 from public.push_subscriptions), 'the other account could not delete the subscription');

set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f1');
do $$ begin for i in 1..199 loop insert into public.scheduled_notifications (send_at, title, body, tag) values (now() + make_interval(hours => i), 't', 'b', 'x' || i); end loop; end $$;
select t.fails($$insert into public.scheduled_notifications (send_at, title, body, tag) values (now(), 't', 'b', 'one-too-many')$$, 'capped at 200 future reminders');
reset role;
set role anon;
select t.fails('select * from public.scheduled_notifications', 'logged out: read reminders');
reset role;
\echo 'All notification tests passed.'
