import { addDays, fromISODate, toISODate } from './format';
import { bool, num, str } from './meta';
import { t } from './i18n';

export interface Payday {
  id: string;
  day: number;
  weekend: 'before' | 'after' | 'none';
  amount: number;
  sourceId: string | null;
  auto: boolean;
  autoFrom: string | null;
}

export interface PaydaySettings {
  enabled: boolean;
  items: Payday[];
}

const normaliseItem = (raw: unknown, i: number): Payday => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const w = r.weekend;
  return {
    id: typeof r.id === 'string' ? r.id : `payday-${i}`,
    day: num(r.day, 28, 1, 31),
    weekend: w === 'after' || w === 'none' ? w : 'before',
    amount: num(r.amount, 0, 0, 1e7),
    sourceId: typeof r.sourceId === 'string' ? r.sourceId : null,
    auto: bool(r.auto, false),
    autoFrom: typeof r.autoFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.autoFrom) ? r.autoFrom : null,
  };
};

export const normalisePaydays = (raw: unknown): PaydaySettings => {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (Array.isArray(r.items)) return { enabled: bool(r.enabled, false), items: r.items.slice(0, 8).map(normaliseItem) };
  if (typeof r.day === 'number') return { enabled: bool(r.enabled, false), items: [normaliseItem(r, 0)] };
  return { enabled: false, items: [] };
};

export const newPayday = (day = 28): Payday => ({ id: `payday-${Date.now().toString(36)}`, day, weekend: 'before', amount: 0, sourceId: null, auto: false, autoFrom: null });

export function paydayIn(ym: string, p: Pick<Payday, 'day' | 'weekend'>): string {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  let d = new Date(y, m - 1, Math.min(p.day, last));
  const dow = d.getDay();
  if (p.weekend === 'before' && (dow === 0 || dow === 6)) d = addDays(d, dow === 6 ? -1 : -2);
  if (p.weekend === 'after' && (dow === 0 || dow === 6)) d = addDays(d, dow === 6 ? 2 : 1);
  return toISODate(d);
}

const ymOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function nextPayday(fromIso: string, p: Pick<Payday, 'day' | 'weekend'>): string {
  const from = fromISODate(fromIso);
  const thisMonth = paydayIn(ymOf(from), p);
  if (thisMonth >= fromIso) return thisMonth;
  return paydayIn(ymOf(new Date(from.getFullYear(), from.getMonth() + 1, 1)), p);
}

export function lastPayday(fromIso: string, p: Pick<Payday, 'day' | 'weekend'>): string {
  const from = fromISODate(fromIso);
  const thisMonth = paydayIn(ymOf(from), p);
  if (thisMonth <= fromIso) return thisMonth;
  return paydayIn(ymOf(new Date(from.getFullYear(), from.getMonth() - 1, 1)), p);
}

export function upcomingPaydays(fromIso: string, items: Payday[]) {
  return items.map((p) => ({ p, date: nextPayday(fromIso, p) })).sort((a, b) => a.date.localeCompare(b.date));
}

export const daysBetween = (a: string, b: string) =>
  Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 86_400_000);

export interface TaxPot {
  enabled: boolean;
  pct: number;
  sourceIds: string[];
  setAside: { id: string; date: string; amount: number }[];
}

export const normaliseTax = (raw: unknown): TaxPot => {
  const r = (raw ?? {}) as Record<string, unknown>;
  const ids = Array.isArray(r.sourceIds) ? r.sourceIds.filter((x): x is string => typeof x === 'string') : [];
  const moves = Array.isArray(r.setAside)
    ? r.setAside
        .map((x) => x as Record<string, unknown>)
        .filter((x) => typeof x.date === 'string' && typeof x.amount === 'number')
        .map((x) => ({ id: str(x.id, String(Math.random())), date: x.date as string, amount: x.amount as number }))
    : [];
  return { enabled: bool(r.enabled, false), pct: num(r.pct, 20, 0, 80), sourceIds: ids, setAside: moves };
};

export function taxYear(iso: string): { start: string; end: string; label: string } {
  const [y] = iso.split('-').map(Number);
  const startYear = iso >= `${y}-04-06` ? y : y - 1;
  return {
    start: `${startYear}-04-06`,
    end: `${startYear + 1}-04-05`,
    label: `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`,
  };
}

export type AccountType = 'current' | 'savings' | 'isa' | 'credit' | 'loan' | 'other';
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  updated: string;
  apr?: number;
  minPayment?: number;
}
export const ACCOUNT_TYPES: Record<AccountType, { label: string; owed: boolean; icon: string }> = {
  current: { label: t('Current account'), owed: false, icon: '🏦' },
  savings: { label: t('Savings'), owed: false, icon: '🐷' },
  isa: { label: t('ISA'), owed: false, icon: '📈' },
  credit: { label: t('Credit card'), owed: true, icon: '💳' },
  loan: { label: t('Loan'), owed: true, icon: '🧾' },
  other: { label: t('Other'), owed: false, icon: '💼' },
};

export const normaliseAccounts = (raw: unknown): Account[] =>
  Array.isArray(raw)
    ? raw
        .map((x) => x as Record<string, unknown>)
        .filter((x) => typeof x.id === 'string' && typeof x.name === 'string')
        .map((x) => ({
          id: x.id as string,
          name: (x.name as string).slice(0, 60),
          type: (x.type as AccountType) in ACCOUNT_TYPES ? (x.type as AccountType) : 'other',
          balance: num(x.balance, 0, -1e9, 1e9),
          updated: str(x.updated, ''),
          apr: typeof x.apr === 'number' ? num(x.apr, 0, 0, 100) : undefined,
          minPayment: typeof x.minPayment === 'number' ? num(x.minPayment, 0, 0, 1e6) : undefined,
        }))
    : [];

export const netWorth = (accounts: Account[]) =>
  accounts.reduce((s, a) => s + (ACCOUNT_TYPES[a.type].owed ? -Math.abs(a.balance) : a.balance), 0);
