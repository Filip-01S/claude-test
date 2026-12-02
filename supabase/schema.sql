-- =====================================================================
-- Pocket Ledger – database schema
-- Run this whole file once in Supabase: Dashboard → SQL Editor → New query.
-- Safe to re-run: it only creates things that don't exist yet and
-- (re)creates the policies.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Lookup lists (editable in the app) ----------

create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  emoji       text,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.income_sources (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

-- ---------- Money in / money out ----------

create table if not exists public.income (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric(12, 2) not null check (amount > 0),
  source_id   uuid references public.income_sources (id) on delete set null,
  date        date not null default current_date,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

create table if not exists public.expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric(12, 2) not null check (amount > 0),
  category_id uuid references public.categories (id) on delete set null,
  date        date not null default current_date,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

-- ---------- Bills & recurring payments ----------

create table if not exists public.bills (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  amount      numeric(12, 2) not null check (amount >= 0),
  frequency   text not null default 'monthly'
              check (frequency in ('weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly', 'once')),
  next_due    date not null,
  category_id uuid references public.categories (id) on delete set null,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

-- ---------- Savings goals ----------

create table if not exists public.savings_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  target_amount numeric(12, 2) not null check (target_amount > 0),
  saved_amount  numeric(12, 2) not null default 0 check (saved_amount >= 0),
  target_date   date,
  created_at    timestamptz not null default now()
);

-- ---------- Indexes ----------

create index if not exists income_user_date_idx    on public.income (user_id, date desc);
create index if not exists expenses_user_date_idx  on public.expenses (user_id, date desc);
create index if not exists bills_user_due_idx      on public.bills (user_id, next_due);
create index if not exists categories_user_idx     on public.categories (user_id);
create index if not exists income_sources_user_idx on public.income_sources (user_id);
create index if not exists savings_goals_user_idx  on public.savings_goals (user_id);

-- ---------- Row Level Security ----------
-- Every table: RLS on, and a user can only see/change rows where user_id = their own id.
-- The anon (logged-out) role gets no table privileges at all.

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'income_sources', 'income', 'expenses', 'bills', 'savings_goals']
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke all on table public.%I from public', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    execute format('drop policy if exists "own rows: select" on public.%I', t);
    execute format('drop policy if exists "own rows: insert" on public.%I', t);
    execute format('drop policy if exists "own rows: update" on public.%I', t);
    execute format('drop policy if exists "own rows: delete" on public.%I', t);

    execute format($p$create policy "own rows: select" on public.%I
                      for select to authenticated
                      using ((select auth.uid()) = user_id)$p$, t);
    execute format($p$create policy "own rows: insert" on public.%I
                      for insert to authenticated
                      with check ((select auth.uid()) = user_id)$p$, t);
    execute format($p$create policy "own rows: update" on public.%I
                      for update to authenticated
                      using ((select auth.uid()) = user_id)
                      with check ((select auth.uid()) = user_id)$p$, t);
    execute format($p$create policy "own rows: delete" on public.%I
                      for delete to authenticated
                      using ((select auth.uid()) = user_id)$p$, t);
  end loop;
end
$$;

-- ---------- Check (optional) ----------
-- Should list all six tables with rowsecurity = true:
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';

-- ---------- Next ----------
-- Then run supabase/migrations/002_accounts_and_approval.sql for accounts,
-- approval and first-sign-in password setup.
