-- Kasa – optional end-to-end encryption
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 007_notifications.sql. Safe to re-run.
--
-- Adds an `enc` column to income, spending, bills and savings goals (invoices
-- already have one). When someone turns on encryption in Settings → Security,
-- the app seals amounts, names and notes on their device and stores the result
-- here; the normal columns hold placeholders. The key never reaches the server.

do $$
declare
  t text;
begin
  foreach t in array array['income', 'expenses', 'bills', 'savings_goals', 'invoices']
  loop
    execute format('alter table public.%I add column if not exists enc text', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_enc_size');
    execute format($c$alter table public.%I add constraint %I check (enc is null or (char_length(enc) <= 20000 and enc ~ '^v1\.'))$c$, t, t || '_enc_size');
  end loop;
end
$$;

notify pgrst, 'reload schema';
