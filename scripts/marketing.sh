#!/usr/bin/env bash
# Rebuilds the marketing images and video in marketing/out from the live app UI,
# using made-up demo data. Needs Playwright's Chromium and ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
export TEST_SUPABASE_URL="https://kasa-test.supabase.co"
VITE_SUPABASE_URL="$TEST_SUPABASE_URL" VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_test_only" VITE_BASE=/claude-test/ \
  npx vite build --outDir dist-test --emptyOutDir --logLevel error
npx vite preview --outDir dist-test --port 4174 --strictPort >/tmp/kasa-preview.log 2>&1 &
PREVIEW=$!
trap 'kill $PREVIEW 2>/dev/null || true' EXIT
for _ in $(seq 1 40); do curl -sf http://localhost:4174/claude-test/ >/dev/null && break; sleep 0.5; done
node marketing/capture-screens.cjs
python3 marketing/make-audio.py
node marketing/render.cjs "$@"
