-- =====================================================================
-- Quid – accounts, approval and forced password setup
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to re-run.
--
-- * Every user gets a profile. New accounts start UNAPPROVED and cannot read
--   or write any financial data until an admin approves them.
-- * Accounts created by an admin in the Supabase dashboard (with a temporary
--   password) must set their own password the first time they sign in.
--   Accounts that request access through the app, or sign in with Google,
--   GitHub, Apple, Facebook or LinkedIn, don't need to.
-- * The first account ever created (the owner) becomes the admin.
-- * Admins can see the list of accounts (email, name, status) – never anyone
--   else's financial data.
-- =====================================================================

create table if not exists public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  email             text,
  display_name      text,
  approved          boolean not null default false,
  rejected          boolean not null default false,
  is_admin          boolean not null default false,
  must_set_password boolean not null default false,
  requested_via_app boolean not null default false,
  created_at        timestamptz not null default now(),
  approved_at       timestamptz
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, public;
-- Users can read; all changes go through the functions below.
revoke insert, update, delete on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;

-- ---------- helpers (security definer: run with the table owner's rights) ----------

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select approved and not rejected from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

revoke all on function public.is_approved() from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_approved() to authenticated;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "profiles: read own or all if admin" on public.profiles;
create policy "profiles: read own or all if admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

-- ---------- new users get a profile automatically ----------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  via_app boolean := coalesce((new.raw_user_meta_data ->> 'signup') = 'app', false);
  -- Google/GitHub/Apple… sign-ins have no password to set.
  email_account boolean := coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email';
begin
  insert into public.profiles (id, email, display_name, approved, must_set_password, requested_via_app)
  values (
    new.id,
    new.email,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''), 80), ''),
    false,                              -- everyone waits for approval
    email_account and not via_app,      -- created by an admin with a temporary password → must choose their own
    via_app or not email_account
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- actions ----------

-- The signed-in user has chosen their own password.
create or replace function public.mark_password_set() returns void
language sql security definer set search_path = public as $$
  update public.profiles set must_set_password = false where id = auth.uid();
$$;

-- Admin only: approve, revoke or reject an account.
create or replace function public.set_approval(target uuid, approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do that' using errcode = '42501';
  end if;
  if target = auth.uid() and not approve then
    raise exception 'You can''t revoke your own access' using errcode = '22023';
  end if;
  update public.profiles
     set approved = approve,
         rejected = not approve,
         approved_at = case when approve then now() else approved_at end
   where id = target;
end;
$$;

-- Admin only: ask an account to choose a new password next time they sign in.
create or replace function public.require_password_reset(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do that' using errcode = '42501';
  end if;
  update public.profiles set must_set_password = true where id = target;
end;
$$;

revoke all on function public.mark_password_set() from public, anon;
revoke all on function public.set_approval(uuid, boolean) from public, anon;
revoke all on function public.require_password_reset(uuid) from public, anon;
grant execute on function public.mark_password_set() to authenticated;
grant execute on function public.set_approval(uuid, boolean) to authenticated;
grant execute on function public.require_password_reset(uuid) to authenticated;

-- ---------- existing accounts ----------

-- Profiles for anyone who already exists: they were created before approval existed, so they're approved.
insert into public.profiles (id, email, approved, approved_at)
select u.id, u.email, true, now() from auth.users u
on conflict (id) do nothing;

-- The first account ever created is the owner and admin.
update public.profiles
   set is_admin = true, approved = true, rejected = false, must_set_password = false
 where id = (select id from auth.users order by created_at asc limit 1);

-- ---------- financial data: approved accounts only ----------

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'income_sources', 'income', 'expenses', 'bills', 'savings_goals']
  loop
    execute format('drop policy if exists "own rows: select" on public.%I', t);
    execute format('drop policy if exists "own rows: insert" on public.%I', t);
    execute format('drop policy if exists "own rows: update" on public.%I', t);
    execute format('drop policy if exists "own rows: delete" on public.%I', t);

    execute format($p$create policy "own rows: select" on public.%I
                      for select to authenticated
                      using ((select auth.uid()) = user_id and (select public.is_approved()))$p$, t);
    execute format($p$create policy "own rows: insert" on public.%I
                      for insert to authenticated
                      with check ((select auth.uid()) = user_id and (select public.is_approved()))$p$, t);
    execute format($p$create policy "own rows: update" on public.%I
                      for update to authenticated
                      using ((select auth.uid()) = user_id and (select public.is_approved()))
                      with check ((select auth.uid()) = user_id and (select public.is_approved()))$p$, t);
    execute format($p$create policy "own rows: delete" on public.%I
                      for delete to authenticated
                      using ((select auth.uid()) = user_id and (select public.is_approved()))$p$, t);
  end loop;
end
$$;

notify pgrst, 'reload schema';

revoke all on function public.handle_new_user() from public, anon, authenticated;
