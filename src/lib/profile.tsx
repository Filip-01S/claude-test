import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  approved: boolean;
  rejected: boolean;
  is_admin: boolean;
  must_set_password: boolean;
  requested_via_app: boolean;
  created_at: string;
  approved_at: string | null;
  /** Added by migration 004 – undefined before it's run. */
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  age_confirmed?: boolean;
  /** Added by migration 005. */
  premium_until?: string | null;
  premium_source?: 'stripe' | 'admin' | 'lifetime' | null;
  stripe_status?: string | null;
  stripe_customer_id?: string | null;
  premium_tier?: 'plus' | 'pro' | null;
  premium_interval?: 'month' | 'year' | null;
}

interface Ctx {
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  /** True when the accounts migration hasn't been run yet (single-user mode). */
  legacy: boolean;
  refresh: () => Promise<void>;
}
const ProfileCtx = createContext<Ctx | null>(null);

export function ProfileProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [legacy, setLegacy] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) {
      // Before the accounts migration there is no profiles table: behave exactly as before.
      if (error.code === 'PGRST205' || error.code === '42P01' || /profiles/.test(error.message) && /schema cache|does not exist/.test(error.message)) {
        setLegacy(true);
        setProfile(null);
      } else setError(error.message);
    } else {
      setLegacy(false);
      setProfile(data as Profile | null);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return <ProfileCtx.Provider value={{ profile, loading, error, legacy, refresh }}>{children}</ProfileCtx.Provider>;
}

export function useProfile() {
  const c = useContext(ProfileCtx);
  if (!c) throw new Error('useProfile must be used inside ProfileProvider');
  return c;
}
