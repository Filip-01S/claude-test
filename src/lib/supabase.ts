import { createClient } from '@supabase/supabase-js';

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
const url = env.VITE_SUPABASE_URL;
const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const configError =
  !url || !publishableKey
    ? 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Add them to .env (local) or the GitHub Actions secrets (deploy).'
    : publishableKey.startsWith('sb_secret_') || publishableKey.includes('service_role')
      ? 'A secret key was supplied. This app must only use the publishable key.'
      : null;

export const isAdminPage = typeof location !== 'undefined' && /\/admin\/?$/.test(location.pathname);

export const supabase = createClient(url ?? 'http://localhost', configError ? 'invalid' : publishableKey!, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: isAdminPage ? 'kasa-admin-auth' : 'pocket-ledger-auth',
  },
});
