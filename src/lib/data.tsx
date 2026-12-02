import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import type { Bill, Category, Expense, Income, IncomeSource, SavingsGoal, TableName, Tables } from './types';

export const DEFAULT_CATEGORIES: { name: string; emoji: string }[] = [
  { name: 'Groceries', emoji: '🛒' },
  { name: 'Eating out', emoji: '🍔' },
  { name: 'Transport', emoji: '🚆' },
  { name: 'Fuel', emoji: '⛽' },
  { name: 'Bills', emoji: '🧾' },
  { name: 'Shopping', emoji: '🛍️' },
  { name: 'Subscriptions', emoji: '📺' },
  { name: 'Going out', emoji: '🎉' },
  { name: 'Health', emoji: '💊' },
  { name: 'Gifts', emoji: '🎁' },
  { name: 'Other', emoji: '📦' },
];

export const DEFAULT_SOURCES = ['BluePortal apprenticeship', 'Melonly Ltd', 'My limited company', 'Other'];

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

/** Fetch every row (PostgREST caps responses at 1000 rows, so page through). */
async function fetchAll<K extends TableName>(table: K): Promise<Tables[K][]> {
  const pageSize = 1000;
  const out: Tables[K][] = [];
  for (let from = 0; ; from += pageSize) {
    let q = supabase.from(table).select('*');
    for (const o of ORDER[table]) q = q.order(o.column, { ascending: o.ascending });
    const { data, error } = await q.range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...(data ?? []).map((r) => normalise(table, r)));
    if (!data || data.length < pageSize) break;
  }
  return out;
}

interface DataCtx extends Store {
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
            DEFAULT_CATEGORIES.map((c, i) => ({ ...c, sort_order: i })),
            { onConflict: 'user_id,name', ignoreDuplicates: true },
          );
        if (error) throw error;
        next = { ...next, categories: await fetchAll('categories') };
      }
      if (income_sources.length === 0 && income.length === 0) {
        const { error } = await supabase
          .from('income_sources')
          .upsert(
            DEFAULT_SOURCES.map((name, i) => ({ name, sort_order: i })),
            { onConflict: 'user_id,name', ignoreDuplicates: true },
          );
        if (error) throw error;
        next = { ...next, income_sources: await fetchAll('income_sources') };
      }
      setStore(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const insert = useCallback(async <K extends TableName>(table: K, row: Partial<Tables[K]>) => {
    const { data, error } = await supabase.from(table).insert(row as never).select().single();
    if (error) throw error;
    const created = normalise(table, data);
    setStore((s) => ({ ...s, [table]: sortRows(table, [...(s[table] as Tables[K][]), created]) }));
    return created;
  }, []);

  const insertMany = useCallback(async <K extends TableName>(table: K, rows: Partial<Tables[K]>[]) => {
    const created: Tables[K][] = [];
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error } = await supabase.from(table).insert(rows.slice(i, i + 500) as never).select();
      if (error) throw error;
      created.push(...(data ?? []).map((r) => normalise(table, r)));
    }
    setStore((s) => ({ ...s, [table]: sortRows(table, [...(s[table] as Tables[K][]), ...created]) }));
    return created;
  }, []);

  const update = useCallback(async <K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) => {
    const { data, error } = await supabase.from(table).update(patch as never).eq('id', id).select().single();
    if (error) throw error;
    const updated = normalise(table, data);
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
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) throw error;
    setStore((s) => ({ ...s, [table]: (s[table] as { id: string }[]).filter((r) => r.id !== id) }));
  }, []);

  const clearAll = useCallback(async () => {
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
      return {
      ...store,
      loading,
      error,
      reload,
      insert,
      update,
      insertMany,
      remove,
      categoryById: new Map(store.categories.map((c) => [c.id, c])),
      sourceById: new Map(store.income_sources.map((s) => [s.id, s])),
      categoryColor: (id) => {
        const i = id ? index.get(id) : undefined;
        return i === undefined ? 'var(--c10)' : CATEGORY_COLOURS[i % CATEGORY_COLOURS.length];
      },
      clearAll,
    };
    },
    [store, loading, error, reload, insert, update, insertMany, remove, clearAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

export type { Bill, Category, Expense, Income, IncomeSource, SavingsGoal };
