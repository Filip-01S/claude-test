create or replace function public.public_pricing() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'paywall', s.paywall_enabled,
    'open_signups', s.open_signups,
    'trial_days', s.trial_days,
    'plans', jsonb_build_object(
      'plus', jsonb_build_object(
        'name', s.plans -> 'plus' -> 'name',
        'monthly', s.plans -> 'plus' -> 'monthly_amount',
        'yearly', s.plans -> 'plus' -> 'yearly_amount'),
      'pro', jsonb_build_object(
        'enabled', coalesce((s.plans -> 'pro' ->> 'enabled')::boolean, true),
        'name', s.plans -> 'pro' -> 'name',
        'monthly', s.plans -> 'pro' -> 'monthly_amount',
        'yearly', s.plans -> 'pro' -> 'yearly_amount')),
    'features', coalesce((
      select jsonb_object_agg(e.key, e.value)
        from jsonb_each(s.feature_tiers) e
       where e.value in ('"plus"'::jsonb, '"pro"'::jsonb)
         and not (e.key = any (s.disabled_features))
    ), '{}'::jsonb))
  from public.app_settings s
  where s.id = 1
$$;
revoke all on function public.public_pricing() from public;
grant execute on function public.public_pricing() to anon, authenticated;
