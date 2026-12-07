-- A minimal stand-in for the parts of Supabase the migrations rely on, so the
-- security rules can be tested on a plain Postgres (locally or in CI).
-- NOT for use in a real Supabase project.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (
  id uuid primary key, email text, created_at timestamptz default now(),
  raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{"provider":"email"}',
  last_sign_in_at timestamptz, email_confirmed_at timestamptz
);
create function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Supabase grants broad default privileges on public; copy that so the tests
-- prove the migrations' own revokes and row-level security do the work.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated, public;

-- The owner signed up before the approval migration existed.
insert into auth.users (id, email, created_at) values ('00000000-0000-0000-0000-00000000000a', 'owner@example.com', now() - interval '30 days');

-- Test helpers
create schema t;
grant usage on schema t to anon, authenticated;
create function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAILED: %', label; end if;
  raise notice 'ok - %', label;
end $$;
create function t.fails(q text, label text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    raise notice 'ok - % (refused: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAILED (was allowed): %', label;
end $$;
-- Act as a signed-in user. aal2 = they entered a two-factor code this session.
create function t.as_user(id text, aal text default 'aal1') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id, 'aal', aal, 'role', 'authenticated')::text, false);
$$;
grant execute on all functions in schema t to anon, authenticated;

-- Storage (receipts, migration 013): just enough of Supabase's storage schema.
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid, created_at timestamptz default now(), unique (bucket_id, name));
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema storage to anon, authenticated;
grant all on storage.objects to anon, authenticated;
grant select on storage.buckets to anon, authenticated;
grant execute on function storage.foldername(text) to anon, authenticated;
