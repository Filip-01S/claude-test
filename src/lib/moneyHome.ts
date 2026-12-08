// "Money home": what sending money to Poland really costs, compared with the NBP mid rate on the day.

export interface Transfer {
  id: string;
  date: string;
  gbp: number;
  pln: number;
  provider: string;
}

const iso = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

export const normaliseTransfers = (raw: unknown): Transfer[] =>
  Array.isArray(raw)
    ? raw
        .map((x) => x as Record<string, unknown>)
        .map((x) => ({ id: String(x.id ?? ''), date: iso(x.date), gbp: pos(x.gbp), pln: pos(x.pln), provider: typeof x.provider === 'string' ? x.provider.slice(0, 40) : '' }))
        .filter((x) => x.id && x.date && x.gbp > 0 && x.pln > 0)
        .slice(0, 200)
    : [];

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Hidden cost in pounds: what you paid minus what the złoty that arrived were worth at the mid rate. */
export function transferCost(t: Pick<Transfer, 'gbp' | 'pln'>, midRate: number): { cost: number; pct: number; yourRate: number } {
  const worth = midRate > 0 ? t.pln / midRate : t.gbp;
  const cost = r2(t.gbp - worth);
  return { cost, pct: t.gbp > 0 ? r2((cost / t.gbp) * 100) : 0, yourRate: t.gbp > 0 ? Math.round((t.pln / t.gbp) * 10000) / 10000 : 0 };
}

export interface ProviderSummary {
  provider: string;
  count: number;
  sent: number;
  cost: number;
  pct: number;
}

/** Totals for the last 12 months and an average cost per provider, cheapest first. */
export function transferSummary(list: Transfer[], rateOn: (d: string) => number, todayIso: string) {
  const from = `${Number(todayIso.slice(0, 4)) - 1}${todayIso.slice(4)}`;
  const recent = list.filter((t) => t.date > from && t.date <= todayIso);
  const by = new Map<string, ProviderSummary>();
  let sent = 0;
  let cost = 0;
  for (const t of recent) {
    const c = transferCost(t, rateOn(t.date)).cost;
    sent += t.gbp;
    cost += c;
    const key = t.provider.trim() || '–';
    const p = by.get(key) ?? { provider: key, count: 0, sent: 0, cost: 0, pct: 0 };
    p.count++;
    p.sent += t.gbp;
    p.cost += c;
    by.set(key, p);
  }
  const providers = [...by.values()].map((p) => ({ ...p, sent: r2(p.sent), cost: r2(p.cost), pct: p.sent ? r2((p.cost / p.sent) * 100) : 0 })).sort((a, b) => a.pct - b.pct);
  return { count: recent.length, sent: r2(sent), cost: r2(cost), pct: sent ? r2((cost / sent) * 100) : 0, providers };
}
