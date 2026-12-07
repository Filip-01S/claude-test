-- Kasa – promotion codes at checkout, and plans for the new features
-- (accountant pack, monthly PDF report, savings challenges).
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 011_tiers_and_admin.sql. Safe to re-run.
--
-- Adds:
--   * app_settings.promo_codes – show "Add promotion code" on the Stripe checkout page
--     (the codes themselves are made in Stripe → Product catalogue → Coupons)
--   * app_settings.defaults_version – which set of default feature plans has been applied,
--     so re-running this file never overwrites plans you've changed in Admin → Plans

alter table public.app_settings add column if not exists promo_codes boolean not null default false;
alter table public.app_settings add column if not exists defaults_version int not null default 11;

-- New features get a plan once: the accountant pack is Pro, the others Plus.
update public.app_settings
   set feature_tiers = feature_tiers || '{"tax_pack": "pro", "month_report": "plus", "challenges": "plus"}'::jsonb,
       premium_features = array(select jsonb_object_keys(feature_tiers || '{"tax_pack": "pro", "month_report": "plus", "challenges": "plus"}'::jsonb)),
       defaults_version = 12
 where defaults_version < 12;

-- Premium settings in one go. cfg holds any of: paywall, bypass, feature_tiers, plans,
-- trial_days, nudge_days, promo_codes, pay_link, portal.
create or replace function public.admin_update_premium(cfg jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  tiers jsonb := coalesce(cfg -> 'feature_tiers', (select feature_tiers from public.app_settings where id = 1));
  pl jsonb := cfg -> 'plans';
  k text;
begin
  perform public.require_admin();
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
         promo_codes = coalesce((cfg ->> 'promo_codes')::boolean, promo_codes),
         payment_link = case when cfg ? 'pay_link' then nullif(trim(cfg ->> 'pay_link'), '') else payment_link end,
         portal_link = case when cfg ? 'portal' then nullif(trim(cfg ->> 'portal'), '') else portal_link end,
         updated_at = now()
   where id = 1;
  perform public.log_admin('premium settings', null,
    case when coalesce((cfg ->> 'paywall')::boolean, false) then 'paywall on' else 'paywall off' end);
end;
$$;
revoke all on function public.admin_update_premium(jsonb) from public, anon;
grant execute on function public.admin_update_premium(jsonb) to authenticated;

notify pgrst, 'reload schema';
