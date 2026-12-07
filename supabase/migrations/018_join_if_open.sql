-- Lets a waiting account approve itself while sign-ups are open, so nobody is left
-- on "Waiting for approval" if they signed up while sign-ups were closed or an older
-- sign-up trigger was in place. Declined accounts stay declined.
create or replace function public.join_if_open() returns boolean
language plpgsql security definer set search_path = public as $$
declare
  ok boolean;
begin
  if auth.uid() is null then
    return false;
  end if;
  update public.profiles
     set approved = true, approved_at = now()
   where id = auth.uid()
     and not approved
     and not rejected
     and coalesce((select open_signups from public.app_settings where id = 1), false);
  select approved and not rejected into ok from public.profiles where id = auth.uid();
  return coalesce(ok, false);
end;
$$;
revoke all on function public.join_if_open() from public, anon;
grant execute on function public.join_if_open() to authenticated;
