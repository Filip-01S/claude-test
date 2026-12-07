import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { str } from './meta';
import { decryptRow, encryptRow } from './e2eHooks';

export interface InvoiceItem {
  description: string;
  qty: number;
  unit: number;
}
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'void';
export interface Invoice {
  id: string;
  number: string;
  client_name: string;
  client_email: string | null;
  client_address: string | null;
  issue_date: string;
  due_date: string;
  items: InvoiceItem[];
  vat_rate: number;
  notes: string | null;
  status: InvoiceStatus;
  paid_date: string | null;
  income_id: string | null;
  source_id: string | null;
  created_at: string;
}

export interface InvoiceProfile {
  name: string;
  address: string;
  email: string;
  companyNumber: string;
  vatNumber: string;
  bank: string;
  prefix: string;
  footer: string;
  defaultDays: number;
}
export const normaliseInvoiceProfile = (raw: unknown): InvoiceProfile => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const s = (k: string, max: number, d = '') => str(r[k], d).slice(0, max);
  const days = typeof r.defaultDays === 'number' && r.defaultDays >= 0 && r.defaultDays <= 365 ? r.defaultDays : 30;
  return {
    name: s('name', 120),
    address: s('address', 400),
    email: s('email', 200),
    companyNumber: s('companyNumber', 20),
    vatNumber: s('vatNumber', 20),
    bank: s('bank', 300),
    prefix: s('prefix', 12, 'INV-'),
    footer: s('footer', 300),
    defaultDays: days,
  };
};

const r2 = (n: number) => Math.round(n * 100) / 100;
export function totals(inv: Pick<Invoice, 'items' | 'vat_rate'>) {
  const subtotal = r2(inv.items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unit) || 0), 0));
  const vat = r2((subtotal * (Number(inv.vat_rate) || 0)) / 100);
  return { subtotal, vat, total: r2(subtotal + vat) };
}

export function nextNumber(existing: string[], prefix: string): string {
  let max = 0;
  let width = 3;
  for (const n of existing) {
    if (!n.startsWith(prefix)) continue;
    const m = n.slice(prefix.length).match(/^(\d+)$/);
    if (m) {
      max = Math.max(max, Number(m[1]));
      width = Math.max(width, m[1].length);
    }
  }
  return `${prefix}${String(max + 1).padStart(width, '0')}`;
}

export const effectiveStatus = (inv: Invoice, todayIso: string): InvoiceStatus | 'overdue' =>
  inv.status === 'sent' && inv.due_date < todayIso ? 'overdue' : inv.status;

const normalise = (row: Record<string, unknown>): Invoice => {
  const items = Array.isArray(row.items) ? (row.items as Record<string, unknown>[]) : [];
  return {
    ...(row as unknown as Invoice),
    vat_rate: Number(row.vat_rate) || 0,
    items: items.map((i) => ({ description: String(i.description ?? ''), qty: Number(i.qty) || 0, unit: Number(i.unit) || 0 })),
  };
};

interface Ctx {
  invoices: Invoice[];
  available: boolean;
  loading: boolean;
  save: (inv: Partial<Invoice> & { id?: string }) => Promise<Invoice>;
  remove: (id: string) => Promise<void>;
  reload: () => Promise<void>;
}
const InvoicesCtx = createContext<Ctx | null>(null);

export function InvoicesProvider({ children }: { children: ReactNode }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from('invoices').select('*').order('issue_date', { ascending: false }).order('number', { ascending: false });
    if (error) {
      setAvailable(false);
      setInvoices([]);
    } else {
      setAvailable(true);
      const rows = await Promise.all((data ?? []).map((r) => decryptRow('invoices', r as Record<string, unknown>)));
      setInvoices(rows.map(normalise));
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const save = useCallback(async (inv: Partial<Invoice> & { id?: string }) => {
    const { id, created_at: _c, ...rest } = inv as Invoice;
    void _c;
    const row = await encryptRow('invoices', rest as unknown as Record<string, unknown>);
    const q = id ? supabase.from('invoices').update(row).eq('id', id) : supabase.from('invoices').insert(row);
    const { data, error } = await q.select().single();
    if (error) throw error;
    const saved = normalise(await decryptRow('invoices', data as Record<string, unknown>));
    setInvoices((xs) => {
      const others = xs.filter((x) => x.id !== saved.id);
      return [saved, ...others].sort((a, b) => b.issue_date.localeCompare(a.issue_date) || b.number.localeCompare(a.number));
    });
    return saved;
  }, []);

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from('invoices').delete().eq('id', id);
    if (error) throw error;
    setInvoices((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const value = useMemo(() => ({ invoices, available, loading, save, remove, reload }), [invoices, available, loading, save, remove, reload]);
  return <InvoicesCtx.Provider value={value}>{children}</InvoicesCtx.Provider>;
}

export function useInvoices(): Ctx {
  return useContext(InvoicesCtx) ?? { invoices: [], available: false, loading: false, save: async () => Promise.reject(new Error('unavailable')), remove: async () => {}, reload: async () => {} };
}
