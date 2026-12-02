-- =====================================================================
-- Quid – admin tools
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 002_accounts_and_approval.sql. Safe to re-run.
--
-- Adds: account details for admins (last sign-in, email confirmed, entry
-- count, last active – counts and dates only, never what anyone entered),
-- private admin notes, admin roles, account deletion and an activity log.
-- Every function checks that the caller is an admin.
-- =====================================================================

alter table public.profiles add column if not exists admin_note text check (char_length(admin_note) <= 500);

-- ---------- activity log ----------

create table if not exists public.admin_audit (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor      uuid references auth.users (id) on delete set null,
  actor_email text,
  action     text not null,
  target     uuid,
  target_email text,
  detail     text
);
alter table public.admin_audit enable row level security;
revoke all on table public.admin_audit from anon, public, authenticated;
grant select on table public.admin_audit to authenticated;
drop policy if exists "audit: admins read" on public.admin_audit;
create policy "audit: admins read" on public.admin_audit for select to authenticated using ((select public.is_admin()));

create or replace function public.log_admin(action text, target uuid, detail text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.admin_audit (actor, actor_email, action, target, target_email, detail)
  values (auth.uid(), (select email from public.profiles where id = auth.uid()), action, target,
          (select email from public.profiles where id = target), detail);
$$;
revoke all on function public.log_admin(text, uuid, text) from public, anon, authenticated;

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do that' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.require_admin() from public, anon, authenticated;

-- ---------- existing actions now write to the log ----------

create or replace function public.set_approval(target uuid, approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if target = auth.uid() and not approve then
    raise exception 'You can''t revoke your own access' using errcode = '22023';
  end if;
  update public.profiles
     set approved = approve,
         rejected = not approve,
         approved_at = case when approve then now() else approved_at end
   where id = target;
  perform public.log_admin(case when approve then 'approved' else 'declined or revoked' end, target);
end;
$$;

create or replace function public.require_password_reset(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.profiles set must_set_password = true where id = target;
  perform public.log_admin('asked for a new password', target);
end;
$$;

-- ---------- new actions ----------

create or replace function public.set_admin(target uuid, make boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if target = auth.uid() and not make then
    raise exception 'You can''t remove your own admin role' using errcode = '22023';
  end if;
  update public.profiles
     set is_admin = make,
         approved = case when make then true else approved end,
         rejected = case when make then false else rejected end
   where id = target;
  perform public.log_admin(case when make then 'made admin' else 'removed admin' end, target);
end;
$$;

create or replace function public.set_admin_note(target uuid, note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.profiles set admin_note = nullif(left(trim(note), 500), '') where id = target;
  perform public.log_admin('updated note', target);
end;
$$;

-- Deletes the sign-in and (through foreign keys) every row of their data.
create or replace function public.delete_account(target uuid, confirm_email text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  e text;
begin
  perform public.require_admin();
  if target = auth.uid() then
    raise exception 'You can''t delete your own account here' using errcode = '22023';
  end if;
  select email into e from public.profiles where id = target;
  if e is null or lower(e) <> lower(trim(confirm_email)) then
    raise exception 'The email doesn''t match that account' using errcode = '22023';
  end if;
  perform public.log_admin('deleted account', target, e);
  delete from auth.users where id = target;
end;
$$;

-- Account list with details. Counts and dates only – never anyone's entries.
create or replace function public.admin_list_users()
returns table (
  id uuid, email text, display_name text, approved boolean, rejected boolean, is_admin boolean,
  must_set_password boolean, requested_via_app boolean, created_at timestamptz, approved_at timestamptz,
  admin_note text, last_sign_in_at timestamptz, email_confirmed_at timestamptz, provider text,
  entries bigint, last_active date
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
         greatest((select max(x.date) from public.expenses x where x.user_id = p.id), (select max(x.date) from public.income x where x.user_id = p.id))
    from public.profiles p
    left join auth.users u on u.id = p.id
   order by p.created_at desc;
end;
$$;

revoke all on function public.set_admin(uuid, boolean) from public, anon;
revoke all on function public.set_admin_note(uuid, text) from public, anon;
revoke all on function public.delete_account(uuid, text) from public, anon;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.set_admin(uuid, boolean) to authenticated;
grant execute on function public.set_admin_note(uuid, text) to authenticated;
grant execute on function public.delete_account(uuid, text) to authenticated;
grant execute on function public.admin_list_users() to authenticated;

notify pgrst, 'reload schema';
