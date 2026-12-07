grant usage on schema public to service_role;

grant select, update on table public.profiles to service_role;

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
