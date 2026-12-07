-- Kasa – invite friends (referrals) and gift subscriptions.
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 014_household.sql. Safe to re-run.
--
-- Referrals: everyone gets a personal invite link. When someone who signed up with it starts
-- paying (not on a free trial), the inviter gets a month of Plus free – or, if they already
-- pay through Stripe, a month's credit on their next bill (the webhook adds it in Stripe).
-- Gifts: anyone can buy 1, 3 or 12 months of Plus or Pro as a one-off payment and gets a
-- code to give away. Whoever redeems it gets that plan for that long.
--
-- Settings (Admin → Plans): referral_days (0 = referrals off) and gifts_enabled.

do $$ begin
  alter table public.profiles drop constraint if exists profiles_premium_source_check;
  alter table public.profiles add constraint profiles_premium_source_check check (premium_source in ('stripe', 'admin', 'lifetime', 'gift', 'referral'));
end $$;
alter table public.profiles add column if not exists referral_code text unique;

alter table public.app_settings add column if not exists referral_days int not null default 30;
alter table public.app_settings add column if not exists gifts_enabled boolean not null default true;
do $$ begin
  alter table public.app_settings add constraint app_settings_referral_check check (referral_days between 0 and 365);
exception when duplicate_object then null; end $$;

create table if not exists public.referrals (
  referred uuid primary key references auth.users (id) on delete cascade,
  referrer uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz
);
create index if not exists referrals_referrer on public.referrals (referrer);

create table if not exists public.gifts (
  code text primary key,
  tier text not null check (tier in ('plus', 'pro')),
  months int not null check (months in (1, 3, 12)),
  amount numeric(10, 2),
  buyer uuid references auth.users (id) on delete set null,
  stripe_session text unique,
  created_at timestamptz not null default now(),
  redeemed_by uuid references auth.users (id) on delete set null,
  redeemed_at timestamptz
);

alter table public.referrals enable row level security;
alter table public.gifts enable row level security;
-- Inviters see how many friends joined and were rewarded (account ids only – no names or emails).
drop policy if exists "own referrals" on public.referrals;
create policy "own referrals" on public.referrals for select to authenticated using (referrer = auth.uid() or referred = auth.uid());
-- Buyers see the codes they bought; redeemers see the gift they used.
drop policy if exists "own gifts" on public.gifts;
create policy "own gifts" on public.gifts for select to authenticated using (buyer = auth.uid() or redeemed_by = auth.uid());
revoke all on public.referrals, public.gifts from anon;
revoke insert, update, delete on public.referrals, public.gifts from authenticated;
grant select on public.referrals, public.gifts to authenticated;

-- 8 or 12 easy-to-read characters (no 0/O, 1/I/L).
create or replace function public.easy_code(len int) returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '')
    from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') b) x, generate_series(0, len - 1) i
$$;
revoke all on function public.easy_code(int) from public, anon, authenticated;

-- ---------- referrals ----------

create or replace function public.my_referral_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_approved() then raise exception 'Your account isn''t approved yet'; end if;
  select referral_code into c from public.profiles where id = auth.uid();
  while c is null loop
    begin
      update public.profiles set referral_code = public.easy_code(8) where id = auth.uid() returning referral_code into c;
    exception when unique_violation then c := null;
    end;
  end loop;
  return c;
end;
$$;

-- Called once by the app after someone signs up with an invite link.
create or replace function public.claim_referral(code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  if coalesce((select referral_days from public.app_settings where id = 1), 0) = 0 then return false; end if;
  if exists (select 1 from public.referrals where referred = auth.uid()) then return false; end if;
  -- Only new accounts (within 30 days of signing up) can be referred.
  if (select created_at from public.profiles where id = auth.uid()) < now() - interval '30 days' then return false; end if;
  select id into who from public.profiles where referral_code = upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  if who is null or who = auth.uid() then return false; end if;
  insert into public.referrals (referred, referrer) values (auth.uid(), who) on conflict do nothing;
  return true;
end;
$$;

-- Stripe webhook only: someone who was referred has started paying. Rewards the inviter once.
-- Returns the inviter's Stripe customer and the credit (in pounds) when they already pay,
-- so the webhook can add it to their Stripe balance; otherwise gives free days here.
create or replace function public.reward_referral(referred_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  inviter uuid;
  p public.profiles;
  s public.app_settings;
begin
  select * into s from public.app_settings where id = 1;
  if coalesce(s.referral_days, 0) = 0 then return null; end if;
  update public.referrals set rewarded_at = now() where referred = referred_user and rewarded_at is null returning referrer into inviter;
  if inviter is null then return null; end if;
  select * into p from public.profiles where id = inviter;
  if p.premium_source = 'lifetime' then return jsonb_build_object('referrer', inviter, 'reward', 'none'); end if;
  if p.premium_source = 'stripe' and p.premium_until > now() and p.stripe_customer_id is not null then
    return jsonb_build_object('referrer', inviter, 'reward', 'credit', 'customer', p.stripe_customer_id,
      'amount', coalesce((s.plans -> coalesce(p.premium_tier, 'plus') ->> 'monthly_amount')::numeric, 0));
  end if;
  update public.profiles
     set premium_source = 'referral',
         premium_tier = case when premium_until > now() then coalesce(premium_tier, 'plus') else 'plus' end,
         premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => s.referral_days)
   where id = inviter;
  return jsonb_build_object('referrer', inviter, 'reward', 'days', 'days', s.referral_days);
end;
$$;

-- ---------- gifts ----------

-- Stripe webhook only: a gift was paid for. Idempotent per checkout session.
create or replace function public.create_gift(session text, buyer_id uuid, gift_tier text, gift_months int, paid numeric) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  select code into c from public.gifts where stripe_session = session;
  if c is not null then return c; end if;
  loop
    begin
      insert into public.gifts (code, tier, months, amount, buyer, stripe_session)
      values (public.easy_code(12), gift_tier, gift_months, paid, buyer_id, session) returning code into c;
      return c;
    exception when unique_violation then
      select code into c from public.gifts where stripe_session = session;
      if c is not null then return c; end if;
    end;
  end loop;
end;
$$;

create or replace function public.redeem_gift(gift_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  g public.gifts;
  p public.profiles;
begin
  if not public.is_approved() then raise exception 'Your account isn''t approved yet'; end if;
  select * into g from public.gifts
   where code = upper(regexp_replace(coalesce(gift_code, ''), '[^A-Za-z0-9]', '', 'g')) and redeemed_at is null
   for update;
  if g.code is null then raise exception 'That gift code isn''t valid or has already been used'; end if;
  select * into p from public.profiles where id = auth.uid();
  if p.premium_source = 'lifetime' then raise exception 'You already have Premium for life – pass the code on to someone else'; end if;
  if p.premium_source = 'stripe' and p.premium_until > now() then
    raise exception 'You already pay for Premium – cancel first, or pass the code on to someone else';
  end if;
  update public.profiles
     set premium_source = 'gift',
         premium_tier = case when premium_until > now() and premium_tier = 'pro' then 'pro' else g.tier end,
         premium_interval = null,
         premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(months => g.months)
   where id = auth.uid();
  update public.gifts set redeemed_by = auth.uid(), redeemed_at = now() where code = g.code;
  return jsonb_build_object('tier', g.tier, 'months', g.months);
end;
$$;

-- ---------- admin settings: referral reward and gifts ----------

create or replace function public.admin_set_growth(days int, gifts boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.app_settings set referral_days = coalesce(days, referral_days), gifts_enabled = coalesce(gifts, gifts_enabled), updated_at = now() where id = 1;
  perform public.log_admin('referrals and gifts', null, 'referral ' || coalesce(days, -1) || ' days, gifts ' || coalesce(gifts::text, '-'));
end;
$$;

revoke all on function public.my_referral_code() from public, anon;
revoke all on function public.claim_referral(text) from public, anon;
revoke all on function public.reward_referral(uuid) from public, anon, authenticated;
revoke all on function public.create_gift(text, uuid, text, int, numeric) from public, anon, authenticated;
revoke all on function public.redeem_gift(text) from public, anon;
revoke all on function public.admin_set_growth(int, boolean) from public, anon;
grant execute on function public.my_referral_code() to authenticated;
grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.redeem_gift(text) to authenticated;
grant execute on function public.admin_set_growth(int, boolean) to authenticated;
grant execute on function public.reward_referral(uuid) to service_role;
grant execute on function public.create_gift(text, uuid, text, int, numeric) to service_role;

notify pgrst, 'reload schema';
