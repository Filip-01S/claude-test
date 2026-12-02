import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

/**
 * Savings targets, stored in the Supabase user's metadata (syncs across devices, no SQL needed).
 * budgets: monthly spending limit per category id.
 * keepPct: share of income you aim to keep each month.
 */
export interface Targets {
  budgets: Record<string, number>;
  keepPct: number;
  /** Unspent (or overspent) target money from last month carries into this month. */
  rollover: boolean;
}

const DEFAULT: Targets = { budgets: {}, keepPct: 20, rollover: false };

function read(meta: Record<string, unknown> | undefined): Targets {
  const t = (meta?.targets ?? {}) as Partial<Targets>;
  const budgets: Record<string, number> = {};
  if (t.budgets && typeof t.budgets === 'object')
    for (const [k, v] of Object.entries(t.budgets)) if (typeof v === 'number' && v > 0 && v < 1e7) budgets[k] = v;
  const keepPct = typeof t.keepPct === 'number' && t.keepPct >= 0 && t.keepPct <= 90 ? t.keepPct : DEFAULT.keepPct;
  return { budgets, keepPct, rollover: typeof t.rollover === 'boolean' ? t.rollover : DEFAULT.rollover };
}

interface Ctx {
  targets: Targets;
  setTargets: (t: Targets) => Promise<void>;
}
const TargetsCtx = createContext<Ctx | null>(null);

export function TargetsProvider({ userMeta, children }: { userMeta: Record<string, unknown> | undefined; children: ReactNode }) {
  const [targets, setState] = useState<Targets>(() => read(userMeta));
  const setTargets = useCallback(
    async (t: Targets) => {
      const before = targets;
      setState(t);
      const { error } = await supabase.auth.updateUser({ data: { targets: t } });
      if (error) {
        setState(before);
        throw error;
      }
    },
    [targets],
  );
  const value = useMemo(() => ({ targets, setTargets }), [targets, setTargets]);
  return <TargetsCtx.Provider value={value}>{children}</TargetsCtx.Provider>;
}

export function useTargets() {
  const c = useContext(TargetsCtx);
  if (!c) throw new Error('useTargets must be used inside TargetsProvider');
  return c;
}
