-- Kasa – IOUs (who owes you, and what you owe)
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 008_encryption.sql. Safe to re-run.

create table if not exists public.ious (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person      text not null check (char_length(person) between 1 and 80),
  amount      numeric(12, 2) not null check (amount > 0),
  direction   text not null check (direction in ('owed_to_me', 'i_owe')),
  date        date not null default current_date,
  note        text check (char_length(note) <= 200),
  settled_on  date,
  enc         text check (enc is null or (char_length(enc) <= 20000 and enc ~ '^v1\.')),
  created_at  timestamptz not null default now()
);
create index if not exists ious_user_idx on public.ious (user_id, date desc);

alter table public.ious enable row level security;
revoke all on table public.ious from anon, public;
grant select, insert, update, delete on table public.ious to authenticated;
drop policy if exists "own rows" on public.ious;
create policy "own rows" on public.ious for all to authenticated
  using ((select auth.uid()) = user_id and (select public.is_approved()))
  with check ((select auth.uid()) = user_id and (select public.is_approved()));

notify pgrst, 'reload schema';
