-- Kasa – subscription tiers (Plus and Pro, monthly or yearly), more Premium settings,
-- announcements and feature switches.
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 010_server_function_grants.sql. Safe to re-run.
--
-- Adds:
--   * profiles.premium_tier ('plus' or 'pro') and premium_interval ('month' or 'year'),
--     set by the Stripe webhook, or by an admin when giving Premium
--   * app_settings:
--       plans             – names, prices and Stripe price ids of Plus and Pro
--       feature_tiers     – which plan each feature needs ({"forecast": "plus", "invoices": "pro"});
--                           features not listed are free
--       trial_days        – free trial for first-time subscribers (0 = none)
--       nudge_days        – how often free users are reminded about Premium (0 = never)
--       disabled_features – features switched off for everyone
--       announcement      – a message shown at the top of the app
--   * admin functions to change all of these, and to give Premium on a chosen plan
-- Nobody can change their own plan: profiles are only changed through these functions
-- (admins) or the Stripe webhook (service role).

alter table public.profiles add column if not exists premium_tier text;
alter table public.profiles add column if not exists premium_interval text;
do $$ begin
  alter table public.profiles add constraint profiles_premium_tier_check check (premium_tier in ('plus', 'pro'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_premium_interval_check check (premium_interval in ('month', 'year'));
exception when duplicate_object then null; end $$;

alter table public.app_settings add column if not exists plans jsonb not null default '{
  "plus": {"name": "Plus", "monthly_amount": 2.99, "yearly_amount": 29.99, "monthly_price": null, "yearly_price": null},
  "pro":  {"enabled": true, "name": "Pro", "monthly_amount": 5.99, "yearly_amount": 59.99, "monthly_price": null, "yearly_price": null}
}'::jsonb;
alter table public.app_settings add column if not exists feature_tiers jsonb;
alter table public.app_settings add column if not exists trial_days int not null default 0;
alter table public.app_settings add column if not exists nudge_days int not null default 7;
alter table public.app_settings add column if not exists disabled_features text[] not null default '{}';
alter table public.app_settings add column if not exists announcement jsonb;
do $$ begin
  alter table public.app_settings add constraint app_settings_trial_check check (trial_days between 0 and 60);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.app_settings add constraint app_settings_nudge_check check (nudge_days between 0 and 90);
exception when duplicate_object then null; end $$;

-- First run: today's Premium features become Plus; a few move up to Pro, and the newly
-- lockable features get a sensible plan. Change any of it in Admin → Premium.
update public.app_settings
   set feature_tiers = coalesce((select jsonb_object_agg(f, 'plus') from unnest(premium_features) f), '{}'::jsonb)
                       || '{"debt": "pro", "invoices": "pro", "ious": "pro", "tax": "pro", "net_worth": "pro", "themes": "pro", "month_review": "plus", "uk_dates": "plus"}'::jsonb
 where feature_tiers is null;
alter table public.app_settings alter column feature_tiers set default '{}'::jsonb;
update public.app_settings set feature_tiers = '{}'::jsonb where feature_tiers is null;
alter table public.app_settings alter column feature_tiers set not null;

-- ---------- admin actions ----------

-- Premium settings in one go. cfg holds any of: paywall, bypass, feature_tiers, plans,
-- trial_days, nudge_days, pay_link, portal.
create or replace function public.admin_update_premium(cfg jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  tiers jsonb := coalesce(cfg -> 'feature_tiers', (select feature_tiers from public.app_settings where id = 1));
  pl jsonb := cfg -> 'plans';
  k text;
begin
  perform public.require_admin();
  -- Every feature needs 'plus' or 'pro'; anything else is rejected.
  for k in select jsonb_object_keys(tiers) loop
    if tiers ->> k not in ('plus', 'pro') or k !~ '^[a-z_]{2,30}$' then
      raise exception 'Bad plan for %', k;
    end if;
  end loop;
  if pl is not null then
    if jsonb_typeof(pl -> 'plus') <> 'object' or jsonb_typeof(pl -> 'pro') <> 'object' then raise exception 'Bad plans'; end if;
    for k in select unnest(array['plus', 'pro']) loop
      if char_length(coalesce(pl -> k ->> 'name', '')) not between 1 and 20 then raise exception 'Plan names need 1–20 characters'; end if;
      if coalesce((pl -> k ->> 'monthly_amount')::numeric, 0) < 0 or coalesce((pl -> k ->> 'yearly_amount')::numeric, 0) < 0 then raise exception 'Bad price'; end if;
      if coalesce(pl -> k ->> 'monthly_price', '') !~ '^(price_[A-Za-z0-9]+)?$' or coalesce(pl -> k ->> 'yearly_price', '') !~ '^(price_[A-Za-z0-9]+)?$' then
        raise exception 'Stripe price ids start with price_';
      end if;
    end loop;
  end if;
  update public.app_settings
     set paywall_enabled = coalesce((cfg ->> 'paywall')::boolean, paywall_enabled),
         admin_bypass = coalesce((cfg ->> 'bypass')::boolean, admin_bypass),
         feature_tiers = tiers,
         premium_features = array(select jsonb_object_keys(tiers)),
         plans = coalesce(pl, plans),
         trial_days = coalesce((cfg ->> 'trial_days')::int, trial_days),
         nudge_days = coalesce((cfg ->> 'nudge_days')::int, nudge_days),
         payment_link = case when cfg ? 'pay_link' then nullif(trim(cfg ->> 'pay_link'), '') else payment_link end,
         portal_link = case when cfg ? 'portal' then nullif(trim(cfg ->> 'portal'), '') else portal_link end,
         updated_at = now()
   where id = 1;
  perform public.log_admin('premium settings', null,
    case when coalesce((cfg ->> 'paywall')::boolean, false) then 'paywall on' else 'paywall off' end);
end;
$$;

-- Switch whole features off (or back on) for everyone.
create or replace function public.admin_set_disabled_features(features text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if exists (select 1 from unnest(coalesce(features, '{}')) f where f !~ '^[a-z_]{2,30}$') then raise exception 'Bad feature'; end if;
  update public.app_settings set disabled_features = coalesce(features, '{}'), updated_at = now() where id = 1;
  perform public.log_admin('feature switches', null, coalesce(nullif(array_to_string(features, ', '), ''), 'all on'));
end;
$$;

-- Post (or with empty text, remove) the message shown at the top of the app.
create or replace function public.admin_set_announcement(body text, body_pl text default null, tone text default 'info', link text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if nullif(trim(coalesce(body, '')), '') is null then
    update public.app_settings set announcement = null, updated_at = now() where id = 1;
    perform public.log_admin('announcement removed', null);
    return;
  end if;
  if char_length(body) > 280 or char_length(coalesce(body_pl, '')) > 280 then raise exception 'Keep it under 280 characters'; end if;
  if tone not in ('info', 'warn', 'new') then raise exception 'Bad tone'; end if;
  if coalesce(link, '') !~ '^(https://\S+)?$' then raise exception 'Links must start with https://'; end if;
  update public.app_settings
     set announcement = jsonb_build_object('id', extract(epoch from now())::bigint, 'text', trim(body),
           'text_pl', nullif(trim(coalesce(body_pl, '')), ''), 'tone', tone, 'link', nullif(trim(coalesce(link, '')), '')),
         updated_at = now()
   where id = 1;
  perform public.log_admin('announcement', null, left(body, 80));
end;
$$;

-- Give or remove Premium on a plan. days = null with lifetime = false removes it.
drop function if exists public.admin_set_premium(uuid, int, boolean);
create or replace function public.admin_set_premium(target uuid, days int default null, lifetime boolean default false, tier text default 'plus') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if tier not in ('plus', 'pro') then raise exception 'Bad plan'; end if;
  if lifetime then
    update public.profiles set premium_source = 'lifetime', premium_until = null, premium_tier = tier, premium_interval = null where id = target;
    perform public.log_admin('gave lifetime premium', target, tier);
  elsif days is not null and days > 0 then
    update public.profiles
       set premium_source = case when premium_source = 'stripe' and premium_until > now() then 'stripe' else 'admin' end,
           premium_tier = case when premium_source = 'stripe' and premium_until > now() then premium_tier else tier end,
           premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => days)
     where id = target;
    perform public.log_admin('gave premium', target, tier || ', ' || days || ' days');
  elsif days is null then
    update public.profiles set premium_source = null, premium_until = null, premium_tier = null, premium_interval = null
     where id = target and premium_source is distinct from 'stripe';
    perform public.log_admin('removed premium', target);
  end if;
end;
$$;

-- Change only the plan of Premium an admin gave (Stripe subscribers change theirs in the portal).
create or replace function public.admin_set_tier(target uuid, tier text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if tier not in ('plus', 'pro') then raise exception 'Bad plan'; end if;
  update public.profiles set premium_tier = tier where id = target and premium_source in ('admin', 'lifetime');
  perform public.log_admin('changed plan', target, tier);
end;
$$;

revoke all on function public.admin_update_premium(jsonb) from public, anon;
revoke all on function public.admin_set_disabled_features(text[]) from public, anon;
revoke all on function public.admin_set_announcement(text, text, text, text) from public, anon;
revoke all on function public.admin_set_premium(uuid, int, boolean, text) from public, anon;
revoke all on function public.admin_set_tier(uuid, text) from public, anon;
grant execute on function public.admin_update_premium(jsonb) to authenticated;
grant execute on function public.admin_set_disabled_features(text[]) to authenticated;
grant execute on function public.admin_set_announcement(text, text, text, text) to authenticated;
grant execute on function public.admin_set_premium(uuid, int, boolean, text) to authenticated;
grant execute on function public.admin_set_tier(uuid, text) to authenticated;

-- ---------- account list shows the plan ----------

drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id uuid, email text, display_name text, approved boolean, rejected boolean, is_admin boolean,
  must_set_password boolean, requested_via_app boolean, created_at timestamptz, approved_at timestamptz,
  admin_note text, last_sign_in_at timestamptz, email_confirmed_at timestamptz, provider text,
  entries bigint, last_active date, premium_until timestamptz, premium_source text, stripe_status text,
  premium_tier text, premium_interval text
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
         p.premium_until, p.premium_source, p.stripe_status, p.premium_tier, p.premium_interval
    from public.profiles p
    left join auth.users u on u.id = p.id
   order by p.created_at desc;
end;
$$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

notify pgrst, 'reload schema';
