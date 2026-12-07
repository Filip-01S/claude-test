#!/usr/bin/env bash
# Runs the database security tests on a throwaway Postgres database.
# Usage: PGHOST=localhost PGPORT=5432 PGUSER=postgres scripts/test-sql.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="kasa_test_$$"
psql -q -v ON_ERROR_STOP=1 -d postgres -c "create database $DB" >/dev/null
trap 'psql -q -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true' EXIT
run() { PGOPTIONS="-c client_min_messages=warning" psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$1" >/dev/null; }
# roles are cluster-wide: create them only once
psql -q -d "$DB" -c "do \$\$ begin create role anon nologin; exception when duplicate_object then null; end \$\$; do \$\$ begin create role authenticated nologin; exception when duplicate_object then null; end \$\$; do \$\$ begin create role service_role nologin; exception when duplicate_object then null; end \$\$;" >/dev/null
sed -e '/^create role /d' supabase/tests/00_mock_supabase.sql > "/tmp/mock_$$.sql"
run "/tmp/mock_$$.sql"; rm -f "/tmp/mock_$$.sql"
run supabase/schema.sql
for m in supabase/migrations/*.sql; do run "$m"; run "$m"; done   # twice: every migration must be safe to re-run
# The tests start with approval by hand (75_open_signups.sql covers open sign-ups).
psql -q -d "$DB" -c "update public.app_settings set open_signups = false" >/dev/null
for f in supabase/tests/[1-9]*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" 2>&1 | sed 's/^psql:[^:]*:[0-9]*: //'
done
