import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { decryptRow, encryptRow } from './e2eHooks';
import type { Iou } from './iouBalances';

export type { Iou, IouDirection } from './iouBalances';

const normalise = (row: Record<string, unknown>): Iou => ({ ...(row as unknown as Iou), amount: Number(row.amount) });

interface Ctx {
  ious: Iou[];
  /** False until migration 009 has been run. */
  available: boolean;
  loading: boolean;
  add: (iou: Omit<Iou, 'id' | 'created_at' | 'settled_on'>) => Promise<Iou>;
  update: (id: string, patch: Partial<Iou>) => Promise<Iou>;
  remove: (id: string) => Promise<void>;
}
const IousCtx = createContext<Ctx | null>(null);

const sortIous = (xs: Iou[]) => [...xs].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

export function IousProvider({ children }: { children: ReactNode }) {
  const [ious, setIous] = useState<Iou[]>([]);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    void (async () => {
      const { data, error } = await supabase.from('ious').select('*').order('date', { ascending: false });
      if (!live) return;
      if (error) {
        setAvailable(false);
      } else {
        const rows = await Promise.all((data ?? []).map((r) => decryptRow('ious', r as Record<string, unknown>)));
        if (live) setIous(sortIous(rows.map(normalise)));
      }
      if (live) setLoading(false);
    })();
    return () => {
      live = false;
    };
  }, []);

  const add = useCallback(async (iou: Omit<Iou, 'id' | 'created_at' | 'settled_on'>) => {
    const row = await encryptRow('ious', { ...iou, person: iou.person.trim() } as Record<string, unknown>);
    const { data, error } = await supabase.from('ious').insert(row).select().single();
    if (error) throw error;
    const saved = normalise(await decryptRow('ious', data as Record<string, unknown>));
    setIous((xs) => sortIous([saved, ...xs]));
    return saved;
  }, []);

  const update = useCallback(
    async (id: string, patch: Partial<Iou>) => {
      const current = ious.find((x) => x.id === id) as unknown as Record<string, unknown> | undefined;
      const row = await encryptRow('ious', patch as Record<string, unknown>, current);
      const { data, error } = await supabase.from('ious').update(row).eq('id', id).select().single();
      if (error) throw error;
      const saved = normalise(await decryptRow('ious', data as Record<string, unknown>));
      setIous((xs) => sortIous(xs.map((x) => (x.id === id ? saved : x))));
      return saved;
    },
    [ious],
  );

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from('ious').delete().eq('id', id);
    if (error) throw error;
    setIous((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const value = useMemo(() => ({ ious, available, loading, add, update, remove }), [ious, available, loading, add, update, remove]);
  return <IousCtx.Provider value={value}>{children}</IousCtx.Provider>;
}

export function useIous(): Ctx {
  const ctx = useContext(IousCtx);
  if (!ctx) throw new Error('useIous must be used inside IousProvider');
  return ctx;
}
