-- Kasa – push notifications
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 006_invoices.sql. Safe to re-run. Then follow docs/notifications-setup.md.
--
-- How it works: the app (on your device) works out upcoming reminders – bill due
-- tomorrow, payday today, invoice overdue – and stores only the short message and
-- when to send it. A small server function (supabase/functions/push-send) sends
-- whatever is due to your phone. The server never needs to read your finances.

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint   text not null unique check (endpoint ~ '^https://'),
  p256dh     text not null,
  auth       text not null,
  device     text check (char_length(device) <= 120),
  created_at timestamptz not null default now()
);

create table if not exists public.scheduled_notifications (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  send_at  timestamptz not null,
  title    text not null check (char_length(title) <= 80),
  body     text not null check (char_length(body) <= 200),
  url      text check (url is null or url ~ '^#[a-z-]*$'),
  tag      text not null check (char_length(tag) <= 120),
  sent_at  timestamptz,
  unique (user_id, tag)
);
create index if not exists scheduled_due_idx on public.scheduled_notifications (send_at) where sent_at is null;

do $$
declare
  t text;
begin
  foreach t in array array['push_subscriptions', 'scheduled_notifications']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, public', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format($p$create policy "own rows" on public.%I for all to authenticated
                      using ((select auth.uid()) = user_id and (select public.is_approved()))
                      with check ((select auth.uid()) = user_id and (select public.is_approved()))$p$, t);
  end loop;
end
$$;

-- At most 200 future reminders per account (the app schedules about a month ahead).
create or replace function public.notifications_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.scheduled_notifications where user_id = new.user_id and sent_at is null) >= 200 then
    raise exception 'Too many scheduled reminders' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.notifications_limit() from public, anon, authenticated;
drop trigger if exists notifications_limit on public.scheduled_notifications;
create trigger notifications_limit before insert on public.scheduled_notifications
  for each row execute function public.notifications_limit();

notify pgrst, 'reload schema';
