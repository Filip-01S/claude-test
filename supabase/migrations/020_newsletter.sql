-- Monthly newsletter: opt-in only, one-click unsubscribe without signing in.
-- People can read their own profile but never update it directly, so the switch goes through set_newsletter().
alter table public.profiles add column if not exists newsletter boolean not null default false;
alter table public.profiles add column if not exists newsletter_lang text not null default 'en';
alter table public.profiles add column if not exists newsletter_token uuid not null default gen_random_uuid();
alter table public.profiles add column if not exists newsletter_changed_at timestamptz;
do $$ begin
  alter table public.profiles add constraint profiles_newsletter_lang check (newsletter_lang in ('en', 'pl'));
exception when duplicate_object then null; end $$;
create unique index if not exists profiles_newsletter_token on public.profiles (newsletter_token);

create or replace function public.set_newsletter(subscribe boolean, language text default 'en') returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'signin'; end if;
  update public.profiles
     set newsletter = subscribe,
         newsletter_lang = case when language = 'pl' then 'pl' else 'en' end,
         newsletter_changed_at = now()
   where id = auth.uid();
end $$;
revoke all on function public.set_newsletter(boolean, text) from public, anon;
grant execute on function public.set_newsletter(boolean, text) to authenticated;

-- The link in every newsletter. Works signed out; reveals nothing about the account.
create or replace function public.newsletter_unsubscribe(token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set newsletter = false, newsletter_changed_at = now() where newsletter_token = token and newsletter;
  return true;
end $$;
revoke all on function public.newsletter_unsubscribe(uuid) from public;
grant execute on function public.newsletter_unsubscribe(uuid) to anon, authenticated;

-- What was sent, for the admin page. Only counts, never who received it.
create table if not exists public.newsletters (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 150),
  body text not null check (char_length(body) between 1 and 10000),
  lang text not null check (lang in ('en', 'pl')),
  recipients integer not null default 0,
  sent_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz not null default now()
);
alter table public.newsletters enable row level security;
drop policy if exists "admins read newsletters" on public.newsletters;
create policy "admins read newsletters" on public.newsletters for select to authenticated using (public.is_admin());

-- Subscriber counts by language, for the admin compose card.
create or replace function public.newsletter_counts() returns table (lang text, subscribers bigint)
language sql stable security definer set search_path = public as $$
  select newsletter_lang, count(*) from public.profiles
   where newsletter and approved and not rejected and public.is_admin()
   group by newsletter_lang
$$;
revoke all on function public.newsletter_counts() from public, anon;
grant execute on function public.newsletter_counts() to authenticated;
