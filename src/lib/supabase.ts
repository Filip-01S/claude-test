import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Publishable key only (sb_publishable_…). Never a secret / service_role key.
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configError =
  !url || !publishableKey
    ? 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Add them to .env (local) or the GitHub Actions secrets (deploy).'
    : publishableKey.startsWith('sb_secret_') || publishableKey.includes('service_role')
      ? 'A secret key was supplied. This app must only use the publishable key.'
      : null;

export const supabase = createClient(url ?? 'http://localhost', configError ? 'invalid' : publishableKey!, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'pocket-ledger-auth',
  },
});
