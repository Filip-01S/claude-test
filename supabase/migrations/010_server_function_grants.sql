-- Kasa – let the server-side Edge Functions use the tables they need.
--
-- The Edge Functions (stripe-webhook, stripe-billing, push-send) connect as Supabase's
-- `service_role`. Newer Supabase projects don't grant that role access to tables
-- automatically, so without this the Stripe webhook fails with
-- "permission denied" (error 42501) and Premium never switches on.
--
-- service_role is only ever used on Supabase's servers (its key is never in the app),
-- and it only gets the tables and actions the functions use. Safe to run more than once.

grant usage on schema public to service_role;

-- Stripe: read and update Premium status on accounts.
grant select, update on table public.profiles to service_role;

-- Push notifications (migration 007) and Premium settings (migration 005), if present.
do $$
begin
  if to_regclass('public.app_settings') is not null then
    grant select on table public.app_settings to service_role;
  end if;
  if to_regclass('public.scheduled_notifications') is not null then
    grant select, update on table public.scheduled_notifications to service_role;
  end if;
  if to_regclass('public.push_subscriptions') is not null then
    grant select, delete on table public.push_subscriptions to service_role;
  end if;
end $$;
