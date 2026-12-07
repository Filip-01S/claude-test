import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { removeAllReceipts, removeReceipts } from './receipts';
import type { Bill, Category, Expense, Income, IncomeSource, SavingsGoal, TableName, Tables } from './types';

export { DEFAULT_CATEGORIES, DEFAULT_SOURCES } from './defaults';
import { DEFAULT_CATEGORIES, DEFAULT_SOURCES, displayName } from './defaults';
import { t } from './i18n';
import { decryptRow, encryptRow } from './e2eHooks';

type Store = { [K in TableName]: Tables[K][] };

const EMPTY: Store = { categories: [], income_sources: [], income: [], expenses: [], bills: [], savings_goals: [] };

const ORDER: { [K in TableName]: { column: string; ascending: boolean }[] } = {
  categories: [{ column: 'sort_order', ascending: true }, { column: 'created_at', ascending: true }],
  income_sources: [{ column: 'sort_order', ascending: true }, { column: 'created_at', ascending: true }],
  income: [{ column: 'date', ascending: false }, { column: 'created_at', ascending: false }],
  expenses: [{ column: 'date', ascending: false }, { column: 'created_at', ascending: false }],
  bills: [{ column: 'next_due', ascending: true }],
  savings_goals: [{ column: 'created_at', ascending: true }],
};

const NUMERIC: Partial<Record<TableName, string[]>> = {
  income: ['amount'],
  expenses: ['amount'],
  bills: ['amount'],
  savings_goals: ['target_amount', 'saved_amount'],
};

function normalise<K extends TableName>(table: K, row: Record<string, unknown>): Tables[K] {
  for (const col of NUMERIC[table] ?? []) row[col] = Number(row[col]);
  return row as unknown as Tables[K];
}

/** Rows go out encrypted (when end-to-end encryption is on) and come back readable. */
const seal = (table: TableName, row: unknown, current?: unknown) =>
  encryptRow(table, row as Record<string, unknown>, current as Record<string, unknown> | undefined);
const open = async <K extends TableName>(table: K, row: unknown) => normalise(table, await decryptRow(table, row as Record<string, unknown>));

/** Fetch every row (PostgREST caps responses at 1000 rows, so page through). */
async function fetchAll<K extends TableName>(table: K): Promise<Tables[K][]> {
  const pageSize = 1000;
  const out: Tables[K][] = [];
  for (let from = 0; ; from += pageSize) {
    let q = supabase.from(table).select('*');
    for (const o of ORDER[table]) q = q.order(o.column, { ascending: o.ascending });
    const { data, error } = await q.range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...(await Promise.all((data ?? []).map(async (r) => normalise(table, await decryptRow(table, r))))));
    if (!data || data.length < pageSize) break;
  }
  return out;
}

interface DataCtx extends Store {
  /** Entries added while offline, waiting to be sent. */
  pendingCount: number;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  insert: <K extends TableName>(table: K, row: Partial<Tables[K]>) => Promise<Tables[K]>;
  update: <K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) => Promise<Tables[K]>;
  /** Insert many rows in batches (used by CSV import). */
  insertMany: <K extends TableName>(table: K, rows: Partial<Tables[K]>[]) => Promise<Tables[K][]>;
  remove: (table: TableName, id: string) => Promise<void>;
  categoryById: Map<string, Category>;
  sourceById: Map<string, IncomeSource>;
  /** Stable colour for a category (matches the dashboard chart). */
  categoryColor: (id: string | null | undefined) => string;
  /** Permanently delete every row this user owns, then restore default lists. */
  clearAll: () => Promise<void>;
}

export const CATEGORY_COLOURS = Array.from({ length: 12 }, (_, i) => `var(--c${i + 1})`);
const ALL_TABLES: TableName[] = ['expenses', 'income', 'bills', 'savings_goals', 'categories', 'income_sources'];

const Ctx = createContext<DataCtx | null>(null);

// ---- Offline queue: new spending/income added without a connection is kept on this device and sent later.
type Pending = { tempId: string; table: 'expenses' | 'income'; row: Record<string, unknown> };
const PENDING_KEY = 'pending-entries';
const readPending = (): Pending[] => {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writePending = (p: Pending[]) => {
  try {
    if (p.length) localStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    /* storage unavailable */
  }
};
const isNetworkError = (e: { message?: string } | null | undefined) =>
  !navigator.onLine || /failed to fetch|load failed|network|fetch ?error|networkerror/i.test(e?.message ?? '');
const pendingRow = (p: Pending) => ({ id: p.tempId, created_at: new Date().toISOString(), note: null, ...p.row });
const isPendingId = (id: string) => readPending().some((p) => p.tempId === id);

function sortRows<K extends TableName>(table: K, rows: Tables[K][]): Tables[K][] {
  const order = ORDER[table];
  return [...rows].sort((a, b) => {
    for (const o of order) {
      const av = (a as unknown as Record<string, string | number>)[o.column];
      const bv = (b as unknown as Record<string, string | number>)[o.column];
      if (av === bv) continue;
      const cmp = av < bv ? -1 : 1;
      return o.ascending ? cmp : -cmp;
    }
    return 0;
  });
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>(EMPTY);
  const storeRef = useRef(store);
  storeRef.current = store;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pendingCount, setPendingCount] = useState(() => readPending().length);
  const withPending = (st: Store): Store => {
    const p = readPending();
    if (!p.length) return st;
    const rowsFor = (t: 'expenses' | 'income') => p.filter((x) => x.table === t).map((x) => pendingRow(x) as Record<string, unknown>);
    return {
      ...st,
      expenses: sortRows('expenses', [...st.expenses, ...rowsFor('expenses').map((r) => normalise('expenses', r))]),
      income: sortRows('income', [...st.income, ...rowsFor('income').map((r) => normalise('income', r))]),
    };
  };

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [categories, income_sources, income, expenses, bills, savings_goals] = await Promise.all([
        fetchAll('categories'),
        fetchAll('income_sources'),
        fetchAll('income'),
        fetchAll('expenses'),
        fetchAll('bills'),
        fetchAll('savings_goals'),
      ]);
      let next: Store = { categories, income_sources, income, expenses, bills, savings_goals };

      // First run: seed the editable lists with sensible defaults.
      // (ignoreDuplicates + re-fetch keeps this safe if it ever runs twice at once.)
      if (categories.length === 0 && expenses.length === 0 && bills.length === 0) {
        const { error } = await supabase
          .from('categories')
          .upsert(
            DEFAULT_CATEGORIES.map((c, i) => ({ ...c, name: t(c.name), sort_order: i })),
            { onConflict: 'user_id,name', ignoreDuplicates: true },
          );
        if (error) throw error;
        next = { ...next, categories: await fetchAll('categories') };
      }
      if (income_sources.length === 0 && income.length === 0) {
        const { error } = await supabase
          .from('income_sources')
          .upsert(
            DEFAULT_SOURCES.map((name, i) => ({ name: t(name), sort_order: i })),
            { onConflict: 'user_id,name', ignoreDuplicates: true },
          );
        if (error) throw error;
        next = { ...next, income_sources: await fetchAll('income_sources') };
      }
      setStore(withPending(next));
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Send anything saved offline as soon as we're back online (and on start-up).
  const flushing = useRef(false);
  const flush = useCallback(async () => {
    if (flushing.current || !navigator.onLine) return;
    const queue = readPending();
    if (!queue.length) return;
    flushing.current = true;
    try {
      for (const p of queue) {
        const { data, error } = await supabase.from(p.table).insert((await seal(p.table, p.row)) as never).select().single();
        // 23505 = already saved (e.g. sent from another tab or just before a reload) – nothing more to do.
        if (error && error.code !== '23505') break; // still offline or a real error – try again later
        const created = error ? normalise(p.table, pendingRow(p)) : await open(p.table, data);
        writePending(readPending().filter((x) => x.tempId !== p.tempId));
        setStore((s) => ({ ...s, [p.table]: sortRows(p.table, (s[p.table] as { id: string }[]).map((r) => (r.id === p.tempId ? created : r)) as never) }));
      }
    } finally {
      flushing.current = false;
      setPendingCount(readPending().length);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void flush(), 1500);
    const on = () => void flush();
    window.addEventListener('online', on);
    document.addEventListener('visibilitychange', on);
    return () => {
      clearTimeout(t);
      window.removeEventListener('online', on);
      document.removeEventListener('visibilitychange', on);
    };
  }, [flush]);

  const insert = useCallback(async <K extends TableName>(table: K, row: Partial<Tables[K]>) => {
    const { data, error } = await supabase.from(table).insert((await seal(table, row)) as never).select().single();
    if (error && (table === 'expenses' || table === 'income') && isNetworkError(error)) {
      // Offline: keep it on this device and show it straight away.
      // The entry gets its permanent id now, so if it's ever sent twice the database rejects the copy.
      const id = (row as { id?: string }).id ?? crypto.randomUUID();
      const p: Pending = { tempId: id, table, row: { ...(row as Record<string, unknown>), id } };
      const queue = [...readPending(), p];
      writePending(queue);
      setPendingCount(queue.length);
      const temp = normalise(table, pendingRow(p));
      setStore((s) => ({ ...s, [table]: sortRows(table, [...(s[table] as Tables[K][]), temp]) }));
      return temp;
    }
    if (error) throw error;
    const created = await open(table, data);
    setStore((s) => ({ ...s, [table]: sortRows(table, [...(s[table] as Tables[K][]), created]) }));
    return created;
  }, []);

  const insertMany = useCallback(async <K extends TableName>(table: K, rows: Partial<Tables[K]>[]) => {
    const created: Tables[K][] = [];
    for (let i = 0; i < rows.length; i += 500) {
      const batch = await Promise.all(rows.slice(i, i + 500).map((r) => seal(table, r)));
      const { data, error } = await supabase.from(table).insert(batch as never).select();
      if (error) throw error;
      created.push(...(await Promise.all((data ?? []).map((r) => open(table, r)))));
    }
    setStore((s) => ({ ...s, [table]: sortRows(table, [...(s[table] as Tables[K][]), ...created]) }));
    return created;
  }, []);

  const update = useCallback(async <K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) => {
    if (isPendingId(id)) {
      const queue = readPending().map((p) => (p.tempId === id ? { ...p, row: { ...p.row, ...(patch as Record<string, unknown>) } } : p));
      writePending(queue);
      const p = queue.find((x) => x.tempId === id)!;
      const updated = normalise(table, pendingRow(p) as Record<string, unknown>) as Tables[K];
      setStore((s) => ({ ...s, [table]: sortRows(table, (s[table] as Tables[K][]).map((r) => ((r as { id: string }).id === id ? updated : r))) }));
      return updated;
    }
    const current = (storeRef.current[table] as { id: string }[]).find((r) => r.id === id);
    const { data, error } = await supabase.from(table).update((await seal(table, patch, current)) as never).eq('id', id).select().single();
    if (error) throw error;
    const updated = await open(table, data);
    setStore((s) => ({
      ...s,
      [table]: sortRows(
        table,
        (s[table] as Tables[K][]).map((r) => ((r as { id: string }).id === id ? updated : r)),
      ),
    }));
    return updated;
  }, []);

  const remove = useCallback(async (table: TableName, id: string) => {
    if (isPendingId(id)) {
      const queue = readPending().filter((p) => p.tempId !== id);
      writePending(queue);
      setPendingCount(queue.length);
      setStore((s) => ({ ...s, [table]: (s[table] as { id: string }[]).filter((r) => r.id !== id) }));
      return;
    }
    const { data: gone, error } = await supabase.from(table).delete().eq('id', id).select();
    if (error) throw error;
    // A deleted entry's receipt photo goes too (best effort: a leftover file is only ever visible to its owner).
    const receipt = (gone?.[0] as { receipt?: string | null } | undefined)?.receipt;
    if (receipt) void removeReceipts([receipt]).catch(() => {});
    setStore((s) => ({ ...s, [table]: (s[table] as { id: string }[]).filter((r) => r.id !== id) }));
  }, []);

  const clearAll = useCallback(async () => {
    // Receipt photos first, while the entries still point at them.
    await removeAllReceipts();
    // RLS limits every delete to the signed-in user's own rows.
    for (const t of ALL_TABLES) {
      const { error } = await supabase.from(t).delete().not('id', 'is', null);
      if (error) throw error;
    }
    setStore(EMPTY);
    setLoading(true);
    await reload();
  }, [reload]);

  const value = useMemo<DataCtx>(
    () => {
      const index = new Map(store.categories.map((c, i) => [c.id, i]));
      // Default category/source names are shown in the app's language.
      const categories = store.categories.map((c) => ({ ...c, name: displayName(c.name) }));
      const income_sources = store.income_sources.map((x) => ({ ...x, name: displayName(x.name) }));
      return {
      ...store,
      categories,
      income_sources,
      pendingCount,
      loading,
      error,
      reload,
      insert,
      update,
      insertMany,
      remove,
      categoryById: new Map(categories.map((c) => [c.id, c])),
      sourceById: new Map(income_sources.map((s) => [s.id, s])),
      categoryColor: (id) => {
        const i = id ? index.get(id) : undefined;
        return i === undefined ? 'var(--c10)' : CATEGORY_COLOURS[i % CATEGORY_COLOURS.length];
      },
      clearAll,
    };
    },
    [store, pendingCount, loading, error, reload, insert, update, insertMany, remove, clearAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

export type { Bill, Category, Expense, Income, IncomeSource, SavingsGoal };
