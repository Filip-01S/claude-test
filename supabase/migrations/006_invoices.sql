-- Kasa – invoices
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 005_premium.sql. Safe to re-run.
--
-- Invoices you send to clients: numbered, with line items, due dates and status.
-- Marking one paid logs it as income (linked by income_id). Private to each account,
-- like everything else.

create table if not exists public.invoices (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number         text not null check (char_length(number) between 1 and 40),
  client_name    text not null check (char_length(client_name) between 1 and 120),
  client_email   text check (char_length(client_email) <= 200),
  client_address text check (char_length(client_address) <= 500),
  issue_date     date not null default current_date,
  due_date       date not null,
  items          jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  vat_rate       numeric(5, 2) not null default 0 check (vat_rate between 0 and 100),
  notes          text check (char_length(notes) <= 1000),
  status         text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'void')),
  paid_date      date,
  income_id      uuid references public.income (id) on delete set null,
  source_id      uuid references public.income_sources (id) on delete set null,
  enc            text,
  created_at     timestamptz not null default now(),
  unique (user_id, number)
);
create index if not exists invoices_user_idx on public.invoices (user_id, issue_date desc);

alter table public.invoices enable row level security;
revoke all on table public.invoices from anon, public;
grant select, insert, update, delete on table public.invoices to authenticated;

drop policy if exists "own rows: select" on public.invoices;
drop policy if exists "own rows: insert" on public.invoices;
drop policy if exists "own rows: update" on public.invoices;
drop policy if exists "own rows: delete" on public.invoices;
create policy "own rows: select" on public.invoices for select to authenticated
  using ((select auth.uid()) = user_id and (select public.is_approved()));
create policy "own rows: insert" on public.invoices for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.is_approved()));
create policy "own rows: update" on public.invoices for update to authenticated
  using ((select auth.uid()) = user_id and (select public.is_approved()))
  with check ((select auth.uid()) = user_id and (select public.is_approved()));
create policy "own rows: delete" on public.invoices for delete to authenticated
  using ((select auth.uid()) = user_id and (select public.is_approved()));

-- Invoices can be made a Premium feature from Admin → Premium.
notify pgrst, 'reload schema';
