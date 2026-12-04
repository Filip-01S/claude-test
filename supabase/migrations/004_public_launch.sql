-- Kasa – ready for other people
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 003_admin_tools.sql. Safe to re-run.
--
-- Adds:
--   * terms acceptance (which version, when, and the 18+ confirmation)
--   * delete_my_account: anyone can delete their own account and all their data
--   * messages: feedback, bug reports and data-protection complaints, with
--     admin replies and dates (complaints must be acknowledged within 30 days)
--   * admin actions now need two-factor sign-in (an authenticator app code)

-- ---------- terms ----------

alter table public.profiles add column if not exists terms_version text check (char_length(terms_version) <= 20);
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists age_confirmed boolean not null default false;

-- The signed-in user accepts the current terms (and confirms they are 18 or over).
create or replace function public.accept_terms(version text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if version is null or char_length(version) = 0 or char_length(version) > 20 then
    raise exception 'Invalid terms version' using errcode = '22023';
  end if;
  update public.profiles
     set terms_version = version, terms_accepted_at = now(), age_confirmed = true
   where id = auth.uid();
end;
$$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- New accounts record the terms they agreed to on the sign-up form.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  via_app boolean := coalesce((new.raw_user_meta_data ->> 'signup') = 'app', false);
  email_account boolean := coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email';
  terms text := nullif(left(coalesce(new.raw_user_meta_data ->> 'terms_version', ''), 20), '');
begin
  insert into public.profiles (id, email, display_name, approved, must_set_password, requested_via_app,
                               terms_version, terms_accepted_at, age_confirmed)
  values (
    new.id,
    new.email,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''), 80), ''),
    false,
    email_account and not via_app,
    via_app or not email_account,
    terms,
    case when terms is not null then now() end,
    terms is not null
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------- admin actions need two-factor ----------
-- An admin's session only counts as admin once they've entered an authenticator
-- code this session (Supabase marks it "aal2"). A stolen password alone can't
-- see the account list or change anyone's access.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
     and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$$;

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Only an admin can do that' using errcode = '42501';
  end if;
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'Two-factor sign-in needed for admin actions' using errcode = '42501', hint = 'mfa_required';
  end if;
end;
$$;
revoke all on function public.require_admin() from public, anon, authenticated;

-- ---------- delete your own account ----------

create or replace function public.delete_my_account(confirm_email text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
  e text;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select email into e from public.profiles where id = me;
  if e is null or lower(e) <> lower(trim(confirm_email)) then
    raise exception 'The email doesn''t match your account' using errcode = '22023';
  end if;
  if coalesce((select is_admin from public.profiles where id = me), false)
     and not exists (select 1 from public.profiles where is_admin and id <> me) then
    raise exception 'You''re the only admin – make someone else an admin first' using errcode = '22023';
  end if;
  insert into public.admin_audit (actor, actor_email, action, target, target_email)
  values (me, e, 'deleted own account', me, e);
  -- Cascades to the profile, every financial row and their messages.
  delete from auth.users where id = me;
end;
$$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- ---------- messages: feedback, bugs and complaints ----------

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind         text not null check (kind in ('feedback', 'bug', 'privacy', 'complaint', 'other')),
  body         text not null check (char_length(body) between 1 and 4000),
  status       text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  reply        text check (char_length(reply) <= 4000),
  created_at   timestamptz not null default now(),
  acknowledged_at timestamptz,
  resolved_at  timestamptz
);
create index if not exists messages_user_idx on public.messages (user_id, created_at desc);

alter table public.messages enable row level security;
revoke all on table public.messages from anon, public, authenticated;
grant select on table public.messages to authenticated;
grant insert (kind, body) on table public.messages to authenticated;

-- Anyone signed in can write to you – even before approval, so a complaint can always be made.
drop policy if exists "messages: send own" on public.messages;
create policy "messages: send own" on public.messages
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "messages: read own or all if admin" on public.messages;
create policy "messages: read own or all if admin" on public.messages
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- At most 10 messages a day per account, so the inbox can't be flooded.
create or replace function public.messages_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.messages where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'That''s a lot of messages today – please try again tomorrow' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.messages_rate_limit() from public, anon, authenticated;
drop trigger if exists messages_rate_limit on public.messages;
create trigger messages_rate_limit before insert on public.messages
  for each row execute function public.messages_rate_limit();

-- Admin: mark a message acknowledged/resolved and (optionally) reply.
create or replace function public.admin_update_message(target uuid, new_status text, reply_text text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
begin
  perform public.require_admin();
  if new_status not in ('open', 'acknowledged', 'resolved') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;
  update public.messages
     set status = new_status,
         reply = coalesce(nullif(left(trim(reply_text), 4000), ''), reply),
         acknowledged_at = case when new_status in ('acknowledged', 'resolved') then coalesce(acknowledged_at, now()) else acknowledged_at end,
         resolved_at = case when new_status = 'resolved' then coalesce(resolved_at, now()) when new_status = 'open' then null else resolved_at end
   where id = target
   returning user_id into who;
  if who is not null then
    perform public.log_admin('message ' || new_status, who);
  end if;
end;
$$;
revoke all on function public.admin_update_message(uuid, text, text) from public, anon;
grant execute on function public.admin_update_message(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
