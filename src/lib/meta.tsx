import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

/**
 * Small per-user settings (payday, tax pot, accounts, rules…) kept in the Supabase
 * user's metadata: private to the account, synced across devices, no SQL needed.
 * Supabase merges top-level keys, so each feature owns its own key.
 */
type Meta = Record<string, unknown>;
interface Ctx {
  meta: Meta;
  setMeta: (key: string, value: unknown) => Promise<void>;
}
const MetaCtx = createContext<Ctx | null>(null);

export function MetaProvider({ userMeta, children }: { userMeta: Meta | undefined; children: ReactNode }) {
  const [meta, setState] = useState<Meta>(() => ({ ...(userMeta ?? {}) }));
  const setMeta = useCallback(async (key: string, value: unknown) => {
    let before: unknown;
    setState((m) => {
      before = m[key];
      return { ...m, [key]: value };
    });
    const { error } = await supabase.auth.updateUser({ data: { [key]: value } });
    if (error) {
      setState((m) => ({ ...m, [key]: before }));
      throw error;
    }
  }, []);
  const value = useMemo(() => ({ meta, setMeta }), [meta, setMeta]);
  return <MetaCtx.Provider value={value}>{children}</MetaCtx.Provider>;
}

/** Read and write one settings key, with a default and a validator/normaliser. */
export function useMeta<T>(key: string, normalise: (raw: unknown) => T): [T, (v: T) => Promise<void>] {
  const ctx = useContext(MetaCtx);
  if (!ctx) throw new Error('useMeta must be used inside MetaProvider');
  const value = useMemo(() => normalise(ctx.meta[key]), [ctx.meta, key, normalise]);
  const set = useCallback((v: T) => ctx.setMeta(key, v), [ctx, key]);
  return [value, set];
}

export const num = (v: unknown, d: number, min = -Infinity, max = Infinity) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : d;
export const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
export const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
