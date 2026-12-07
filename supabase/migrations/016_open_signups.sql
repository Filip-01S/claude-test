-- Kasa – open sign-ups (run after 015).
-- While open_signups is on (Admin → Accounts), new accounts are approved straight away, so you
-- no longer approve each one by hand. You can still decline or revoke any account. Turn it off
-- to go back to approving by hand. Safe to run more than once.

alter table public.app_settings add column if not exists open_signups boolean not null default true;

-- New accounts: approved at once while sign-ups are open (same as migration 004 otherwise).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  via_app boolean := coalesce((new.raw_user_meta_data ->> 'signup') = 'app', false);
  email_account boolean := coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email';
  terms text := nullif(left(coalesce(new.raw_user_meta_data ->> 'terms_version', ''), 20), '');
  open boolean := coalesce((select open_signups from public.app_settings where id = 1), false);
begin
  insert into public.profiles (id, email, display_name, approved, approved_at, must_set_password, requested_via_app,
                               terms_version, terms_accepted_at, age_confirmed)
  values (
    new.id,
    new.email,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''), 80), ''),
    open,
    case when open then now() end,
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

-- The sign-up page asks whether sign-ups are open (it's shown before anyone signs in).
create or replace function public.signups_open() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select open_signups from public.app_settings where id = 1), false)
$$;
revoke all on function public.signups_open() from public;
grant execute on function public.signups_open() to anon, authenticated;

-- Admin switch. Opening sign-ups also lets in everyone still waiting (not anyone declined).
create or replace function public.admin_set_open_signups(open boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer := 0;
begin
  perform public.require_admin();
  update public.app_settings set open_signups = open, updated_at = now() where id = 1;
  if open then
    update public.profiles set approved = true, approved_at = now()
     where not approved and not rejected;
    get diagnostics n = row_count;
  end if;
  perform public.log_admin('sign-ups', null, case when open then 'opened, ' || n || ' waiting approved' else 'approval by hand' end);
  return n;
end;
$$;
revoke all on function public.admin_set_open_signups(boolean) from public, anon;
grant execute on function public.admin_set_open_signups(boolean) to authenticated;

-- Everyone waiting right now is let in (declined accounts stay declined).
update public.profiles set approved = true, approved_at = now()
 where not approved and not rejected
   and coalesce((select open_signups from public.app_settings where id = 1), false);
