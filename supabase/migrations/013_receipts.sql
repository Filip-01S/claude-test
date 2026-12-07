-- Kasa – receipt photos on spending entries.
-- Run once in Supabase (SQL Editor → New query → paste ALL of this → Run),
-- after 012_promo_and_new_features.sql. Safe to re-run.
--
-- Adds:
--   * a PRIVATE storage bucket "receipts" (2 MB per photo, JPEG only; encrypted accounts
--     upload already-encrypted files). Each person's photos live in a folder named after
--     their account id, and only that person can read, add or remove them – not other
--     users, and not admins through the app.
--   * expenses.receipt – the file name of the entry's photo (null when there is none)
--   * public.has_feature(f) – may the signed-in person use a feature, given the paywall,
--     their plan and the feature switches? Used here so receipts follow Admin → Plans.

alter table public.expenses add column if not exists receipt text;
do $$ begin
  alter table public.expenses add constraint expenses_receipt_check check (receipt ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$');
exception when duplicate_object then null; end $$;

create or replace function public.has_feature(f text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select not (f = any(s.disabled_features))
       and (not s.paywall_enabled
            or not (s.feature_tiers ? f)
            or (p.is_admin and s.admin_bypass)
            or (public.is_premium(p.id) and (s.feature_tiers ->> f = 'plus' or coalesce(p.premium_tier, 'plus') = 'pro')))
      from public.app_settings s
      left join public.profiles p on p.id = auth.uid()
     where s.id = 1
  ), false)
$$;
revoke all on function public.has_feature(text) from public, anon;
grant execute on function public.has_feature(text) to authenticated;

-- Receipts are a Plus feature unless changed in Admin → Plans.
update public.app_settings
   set feature_tiers = feature_tiers || '{"receipts": "plus"}'::jsonb,
       premium_features = array(select jsonb_object_keys(feature_tiers || '{"receipts": "plus"}'::jsonb)),
       defaults_version = 13
 where defaults_version < 13;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 2097152, array['image/jpeg', 'application/octet-stream'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'application/octet-stream'];

drop policy if exists "receipts: read own" on storage.objects;
drop policy if exists "receipts: add own" on storage.objects;
drop policy if exists "receipts: replace own" on storage.objects;
drop policy if exists "receipts: remove own" on storage.objects;
create policy "receipts: read own" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts: add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text
              and public.is_approved() and public.has_feature('receipts'));
create policy "receipts: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text and public.has_feature('receipts'));
-- Removing is always allowed, even after Premium ends, so people can tidy up.
create policy "receipts: remove own" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
