-- Kasa – shared household (and the family plan: a paying Pro member covers everyone in it).
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 013_receipts.sql. Safe to re-run.
--
-- A household is a SEPARATE shared space. Nothing personal is ever shared: members only
-- see the household's own list of shared spending and who's in it – never each other's
-- entries, budgets or settings. Admins can't see households at all.
--
--   households          – name, who made it
--   household_members   – who's in it (one household per person, up to 6), and the name
--                          they show to the others
--   household_invites   – single-use join codes, valid for 7 days
--   household_entries   – shared spending (split equally between chosen members) and
--                          settle-ups (one member paying another back)
--
-- Shared entries are not end-to-end encrypted (everyone in the household must be able to
-- read them); the app says so.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now()
);
create index if not exists household_members_household on public.household_members (household_id);

create table if not exists public.household_invites (
  code text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);

create table if not exists public.household_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind text not null default 'expense' check (kind in ('expense', 'settle')),
  paid_by uuid not null,
  -- expense: who it's split between (equally). settle: the one member being paid back.
  shared_with uuid[] not null check (cardinality(shared_with) between 1 and 6),
  amount numeric(12, 2) not null check (amount > 0 and amount < 1000000),
  date date not null default current_date,
  note text check (char_length(note) <= 200),
  category text check (char_length(category) <= 30),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists household_entries_household on public.household_entries (household_id, date desc);

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.household_entries enable row level security;

-- ---------- helpers ----------

create or replace function public.my_household() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from public.household_members where user_id = auth.uid()
$$;
revoke all on function public.my_household() from public, anon;
grant execute on function public.my_household() to authenticated;

-- Is someone in this person's household paying for Pro? (The family plan.)
create or replace function public.household_pro(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.household_members me
      join public.household_members other on other.household_id = me.household_id and other.user_id <> me.user_id
      join public.profiles p on p.id = other.user_id
     where me.user_id = uid
       and coalesce(p.premium_tier, 'plus') = 'pro'
       and (p.premium_source = 'lifetime' or p.premium_until > now())
  )
$$;
revoke all on function public.household_pro(uuid) from public, anon;
grant execute on function public.household_pro(uuid) to authenticated, service_role;

-- Premium now also comes from the household.
create or replace function public.is_premium(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select p.premium_source = 'lifetime'
        or p.premium_until > now()
        or (p.is_admin and s.admin_bypass)
      from public.profiles p cross join public.app_settings s
     where p.id = uid
  ), false) or public.household_pro(uid)
$$;

create or replace function public.has_feature(f text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select not (f = any(s.disabled_features))
       and (not s.paywall_enabled
            or not (s.feature_tiers ? f)
            or (p.is_admin and s.admin_bypass)
            or public.household_pro(p.id)
            or ((p.premium_source = 'lifetime' or p.premium_until > now())
                and (s.feature_tiers ->> f = 'plus' or coalesce(p.premium_tier, 'plus') = 'pro')))
      from public.app_settings s
      left join public.profiles p on p.id = auth.uid()
     where s.id = 1
  ), false)
$$;

-- Plan coming from the household, for the app: 'pro' or null.
create or replace function public.my_household_plan() returns text
language sql stable security definer set search_path = public as $$
  select case when public.household_pro(auth.uid()) then 'pro' end
$$;
revoke all on function public.my_household_plan() from public, anon;
grant execute on function public.my_household_plan() to authenticated;

-- A household is a Pro feature (it's the family plan) unless changed in Admin → Plans.
update public.app_settings
   set feature_tiers = feature_tiers || '{"household": "pro"}'::jsonb,
       premium_features = array(select jsonb_object_keys(feature_tiers || '{"household": "pro"}'::jsonb)),
       defaults_version = 14
 where defaults_version < 14;

-- ---------- who can see what ----------

drop policy if exists "members read" on public.households;
create policy "members read" on public.households for select to authenticated using (id = public.my_household());

drop policy if exists "members read" on public.household_members;
create policy "members read" on public.household_members for select to authenticated using (household_id = public.my_household());

drop policy if exists "members read" on public.household_invites;
create policy "members read" on public.household_invites for select to authenticated using (household_id = public.my_household());

drop policy if exists "members read" on public.household_entries;
drop policy if exists "members add" on public.household_entries;
drop policy if exists "members change" on public.household_entries;
drop policy if exists "members remove" on public.household_entries;
create policy "members read" on public.household_entries for select to authenticated using (household_id = public.my_household());
create policy "members add" on public.household_entries for insert to authenticated
  with check (household_id = public.my_household() and created_by = auth.uid()
              and paid_by in (select user_id from public.household_members where household_id = public.my_household())
              and shared_with <@ array(select user_id from public.household_members where household_id = public.my_household()));
create policy "members change" on public.household_entries for update to authenticated
  using (household_id = public.my_household())
  with check (household_id = public.my_household()
              and shared_with <@ array(select user_id from public.household_members where household_id = public.my_household()));
create policy "members remove" on public.household_entries for delete to authenticated using (household_id = public.my_household());

revoke all on public.households, public.household_members, public.household_invites from anon;
revoke insert, update, delete on public.households, public.household_members, public.household_invites from authenticated;
grant select on public.households, public.household_members, public.household_invites to authenticated;
revoke all on public.household_entries from anon;
grant select, insert, update, delete on public.household_entries to authenticated;

-- ---------- actions ----------

create or replace function public.household_create(hh_name text, my_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if not public.is_approved() then raise exception 'Your account isn''t approved yet'; end if;
  if public.my_household() is not null then raise exception 'You''re already in a household'; end if;
  if not public.has_feature('household') then raise exception 'A household needs Pro'; end if;
  insert into public.households (name, created_by) values (trim(hh_name), auth.uid()) returning id into h;
  insert into public.household_members (user_id, household_id, name, role) values (auth.uid(), h, trim(my_name), 'owner');
  return h;
end;
$$;

create or replace function public.household_invite() returns text
language plpgsql security definer set search_path = public as $$
declare
  h uuid := public.my_household();
  c text;
begin
  if h is null then raise exception 'You''re not in a household'; end if;
  if (select role from public.household_members where user_id = auth.uid()) <> 'owner' then raise exception 'Only the household''s owner can invite'; end if;
  if (select count(*) from public.household_members where household_id = h) >= 6 then raise exception 'A household can have up to 6 people'; end if;
  delete from public.household_invites where household_id = h;
  -- 10 characters from an alphabet without look-alikes (0/O, 1/I/L).
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '')
    into c from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') b) x, generate_series(0, 9) i;
  insert into public.household_invites (code, household_id, created_by) values (c, h, auth.uid());
  return c;
end;
$$;

create or replace function public.household_join(invite text, my_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if not public.is_approved() then raise exception 'Your account isn''t approved yet'; end if;
  if public.my_household() is not null then raise exception 'You''re already in a household'; end if;
  select household_id into h from public.household_invites
   where code = upper(regexp_replace(coalesce(invite, ''), '[^A-Za-z0-9]', '', 'g')) and expires_at > now();
  if h is null then raise exception 'That invite code isn''t valid or has expired'; end if;
  if (select count(*) from public.household_members where household_id = h) >= 6 then raise exception 'A household can have up to 6 people'; end if;
  insert into public.household_members (user_id, household_id, name) values (auth.uid(), h, trim(my_name));
  delete from public.household_invites where household_id = h; -- single use
  return h;
end;
$$;

create or replace function public.household_leave() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.household_members where user_id = auth.uid();
end;
$$;

create or replace function public.household_remove(member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select role from public.household_members where user_id = auth.uid()) is distinct from 'owner' then raise exception 'Only the household''s owner can remove people'; end if;
  if member = auth.uid() then raise exception 'Use “Leave household” instead'; end if;
  delete from public.household_members where user_id = member and household_id = public.my_household();
end;
$$;

create or replace function public.household_rename(hh_name text, my_name text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_household() is null then raise exception 'You''re not in a household'; end if;
  if nullif(trim(coalesce(my_name, '')), '') is not null then
    update public.household_members set name = trim(my_name) where user_id = auth.uid();
  end if;
  if nullif(trim(coalesce(hh_name, '')), '') is not null then
    if (select role from public.household_members where user_id = auth.uid()) <> 'owner' then raise exception 'Only the household''s owner can rename it'; end if;
    update public.households set name = trim(hh_name) where id = public.my_household();
  end if;
end;
$$;

-- When someone leaves (or deletes their account): hand ownership on, or remove an empty household.
create or replace function public.household_after_leave() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.household_members where household_id = old.household_id) then
    delete from public.households where id = old.household_id;
  elsif not exists (select 1 from public.household_members where household_id = old.household_id and role = 'owner') then
    update public.household_members set role = 'owner'
     where user_id = (select user_id from public.household_members where household_id = old.household_id order by joined_at limit 1);
  end if;
  return null;
end;
$$;
drop trigger if exists household_after_leave on public.household_members;
create trigger household_after_leave after delete on public.household_members
  for each row execute function public.household_after_leave();

revoke all on function public.household_create(text, text) from public, anon;
revoke all on function public.household_invite() from public, anon;
revoke all on function public.household_join(text, text) from public, anon;
revoke all on function public.household_leave() from public, anon;
revoke all on function public.household_remove(uuid) from public, anon;
revoke all on function public.household_rename(text, text) from public, anon;
revoke all on function public.household_after_leave() from public, anon, authenticated;
grant execute on function public.household_create(text, text) to authenticated;
grant execute on function public.household_invite() to authenticated;
grant execute on function public.household_join(text, text) to authenticated;
grant execute on function public.household_leave() to authenticated;
grant execute on function public.household_remove(uuid) to authenticated;
grant execute on function public.household_rename(text, text) to authenticated;

notify pgrst, 'reload schema';
