import { createClient } from '@supabase/supabase-js';

// import.meta.env is filled in by Vite; it's missing when code runs in plain Node (unit tests).
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
const url = env.VITE_SUPABASE_URL;
// Publishable key only (sb_publishable_…). Never a secret / service_role key.
const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const configError =
  !url || !publishableKey
    ? 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Add them to .env (local) or the GitHub Actions secrets (deploy).'
    : publishableKey.startsWith('sb_secret_') || publishableKey.includes('service_role')
      ? 'A secret key was supplied. This app must only use the publishable key.'
      : null;

// The admin page (/admin/) keeps its own sign-in, separate from the app's, so the owner
// can stay signed in as admin in one tab while using the app as a test account in another.
export const isAdminPage = typeof location !== 'undefined' && /\/admin\/?$/.test(location.pathname);

export const supabase = createClient(url ?? 'http://localhost', configError ? 'invalid' : publishableKey!, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: isAdminPage ? 'kasa-admin-auth' : 'pocket-ledger-auth',
  },
});
