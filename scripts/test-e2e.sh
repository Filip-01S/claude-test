#!/usr/bin/env bash
# Builds the app against a fake Supabase address and runs the browser tests,
# which answer every Supabase request with a mock (tests/e2e/mock.cjs).
set -euo pipefail
cd "$(dirname "$0")/.."
export TEST_SUPABASE_URL="https://quid-test.supabase.co"
VITE_SUPABASE_URL="$TEST_SUPABASE_URL" VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_test_only" VITE_BASE=/claude-test/ \
  npx vite build --outDir dist-test --emptyOutDir --logLevel warn
npx vite preview --outDir dist-test --port 4174 --strictPort --bypass-lock >/tmp/quid-preview.log 2>&1 &
PREVIEW=$!
trap 'kill $PREVIEW 2>/dev/null || true' EXIT
up=0
for _ in $(seq 1 40); do curl -sf http://localhost:4174/claude-test/ >/dev/null && { up=1; break; }; sleep 0.5; done
[ "$up" = 1 ] || { echo "Preview server didn't start:"; cat /tmp/quid-preview.log; exit 1; }
TEST_BASE=http://localhost:4174/claude-test/ node tests/e2e/app.test.cjs
