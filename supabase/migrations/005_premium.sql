-- Kasa – Premium
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 004_public_launch.sql. Safe to re-run.
--
-- Adds:
--   * premium status on each account (from Stripe, or given by an admin)
--   * app_settings: paywall on/off, which features are Premium, admin bypass,
--     price label and the Stripe payment / customer-portal links
--   * admin functions to give or remove Premium and change the settings
-- Nobody can make themselves Premium: profiles can only be changed through
-- these functions (admins) or the Stripe webhook (service role).

alter table public.profiles add column if not exists premium_until timestamptz;
alter table public.profiles add column if not exists premium_source text check (premium_source in ('stripe', 'admin', 'lifetime'));
alter table public.profiles add column if not exists stripe_customer_id text;
alter table public.profiles add column if not exists stripe_subscription_id text;
alter table public.profiles add column if not exists stripe_status text;
create index if not exists profiles_stripe_sub_idx on public.profiles (stripe_subscription_id);

-- ---------- settings (one row) ----------

create table if not exists public.app_settings (
  id               int primary key default 1 check (id = 1),
  paywall_enabled  boolean not null default false,
  admin_bypass     boolean not null default true,
  premium_features text[] not null default array['forecast', 'debt', 'bills_pot', 'price_rises', 'year_review', 'import', 'notifications'],
  price_label      text not null default '£2.99/month' check (char_length(price_label) <= 40),
  payment_link     text check (payment_link is null or payment_link ~ '^https://(buy|checkout)\.stripe\.com/'),
  portal_link      text check (portal_link is null or portal_link ~ '^https://billing\.stripe\.com/'),
  updated_at       timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, public, authenticated;
grant select on table public.app_settings to authenticated;
drop policy if exists "settings: signed-in read" on public.app_settings;
create policy "settings: signed-in read" on public.app_settings for select to authenticated using (true);

-- ---------- is the signed-in person Premium? ----------

create or replace function public.is_premium(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select p.premium_source = 'lifetime'
        or p.premium_until > now()
        or (p.is_admin and s.admin_bypass)
      from public.profiles p cross join public.app_settings s
     where p.id = uid
  ), false)
$$;
revoke all on function public.is_premium(uuid) from public, anon;
grant execute on function public.is_premium(uuid) to authenticated;

-- ---------- admin actions ----------

-- Give or remove Premium. days = null with lifetime = false removes it.
create or replace function public.admin_set_premium(target uuid, days int default null, lifetime boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if lifetime then
    update public.profiles set premium_source = 'lifetime', premium_until = null where id = target;
    perform public.log_admin('gave lifetime premium', target);
  elsif days is not null and days > 0 then
    update public.profiles
       set premium_source = case when premium_source = 'stripe' and premium_until > now() then 'stripe' else 'admin' end,
           premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => days)
     where id = target;
    perform public.log_admin('gave premium', target, days || ' days');
  else
    update public.profiles set premium_source = null, premium_until = null where id = target and premium_source is distinct from 'stripe';
    perform public.log_admin('removed premium', target);
  end if;
end;
$$;

create or replace function public.admin_update_settings(
  paywall boolean, bypass boolean, features text[], price text, pay_link text, portal text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.app_settings
     set paywall_enabled = paywall,
         admin_bypass = bypass,
         premium_features = coalesce(features, premium_features),
         price_label = coalesce(nullif(trim(price), ''), price_label),
         payment_link = nullif(trim(pay_link), ''),
         portal_link = nullif(trim(portal), ''),
         updated_at = now()
   where id = 1;
  perform public.log_admin(case when paywall then 'paywall on' else 'paywall off' end, null, array_to_string(features, ', '));
end;
$$;

revoke all on function public.admin_set_premium(uuid, int, boolean) from public, anon;
revoke all on function public.admin_update_settings(boolean, boolean, text[], text, text, text) from public, anon;
grant execute on function public.admin_set_premium(uuid, int, boolean) to authenticated;
grant execute on function public.admin_update_settings(boolean, boolean, text[], text, text, text) to authenticated;

-- ---------- account list now shows Premium ----------

drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id uuid, email text, display_name text, approved boolean, rejected boolean, is_admin boolean,
  must_set_password boolean, requested_via_app boolean, created_at timestamptz, approved_at timestamptz,
  admin_note text, last_sign_in_at timestamptz, email_confirmed_at timestamptz, provider text,
  entries bigint, last_active date, premium_until timestamptz, premium_source text, stripe_status text
)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  perform public.require_admin();
  return query
  select p.id, p.email, p.display_name, p.approved, p.rejected, p.is_admin,
         p.must_set_password, p.requested_via_app, p.created_at, p.approved_at,
         p.admin_note, u.last_sign_in_at, u.email_confirmed_at,
         coalesce(u.raw_app_meta_data ->> 'provider', 'email'),
         (select count(*) from public.expenses x where x.user_id = p.id) + (select count(*) from public.income x where x.user_id = p.id),
         greatest((select max(x.date) from public.expenses x where x.user_id = p.id), (select max(x.date) from public.income x where x.user_id = p.id)),
         p.premium_until, p.premium_source, p.stripe_status
    from public.profiles p
    left join auth.users u on u.id = p.id
   order by p.created_at desc;
end;
$$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

notify pgrst, 'reload schema';
