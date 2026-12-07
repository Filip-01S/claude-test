/** Household sums: who's paid what, and the fewest payments to settle up. Kept pure for tests. */
export interface HouseholdEntry {
  id: string;
  household_id: string;
  kind: 'expense' | 'settle';
  paid_by: string;
  /** expense: who it's split between; settle: the one person being paid back. */
  shared_with: string[];
  amount: number;
  date: string;
  note: string | null;
  category: string | null;
  created_by: string;
  created_at: string;
}

const pennies = (n: number) => Math.round(n * 100);

/** Each person's balance in pounds: positive = they're owed, negative = they owe. */
export function balancesOf(entries: HouseholdEntry[]): Map<string, number> {
  const p = new Map<string, number>();
  const add = (id: string, n: number) => p.set(id, (p.get(id) ?? 0) + n);
  for (const e of entries) {
    const total = pennies(e.amount);
    add(e.paid_by, total);
    if (e.kind === 'settle') {
      add(e.shared_with[0], -total);
      continue;
    }
    // Split equally; any odd pennies go to the first people listed.
    const people = [...e.shared_with].sort();
    const share = Math.floor(total / people.length);
    let left = total - share * people.length;
    for (const id of people) add(id, -(share + (left-- > 0 ? 1 : 0)));
  }
  return new Map([...p].map(([k, v]) => [k, v / 100]));
}

/** The fewest payments that clear everyone's balance: biggest debtor pays biggest creditor. */
export function settleUp(balances: Map<string, number>): { from: string; to: string; amount: number }[] {
  const owe = [...balances].filter(([, v]) => v < -0.004).map(([k, v]) => ({ k, v: pennies(-v) }));
  const owed = [...balances].filter(([, v]) => v > 0.004).map(([k, v]) => ({ k, v: pennies(v) }));
  const out: { from: string; to: string; amount: number }[] = [];
  owe.sort((a, b) => b.v - a.v || a.k.localeCompare(b.k));
  owed.sort((a, b) => b.v - a.v || a.k.localeCompare(b.k));
  let i = 0, j = 0;
  while (i < owe.length && j < owed.length) {
    const n = Math.min(owe[i].v, owed[j].v);
    out.push({ from: owe[i].k, to: owed[j].k, amount: n / 100 });
    owe[i].v -= n;
    owed[j].v -= n;
    if (!owe[i].v) i++;
    if (!owed[j].v) j++;
  }
  return out;
}

/** My share of one shared expense (0 if I'm not in it). */
export function shareOf(e: HouseholdEntry, me: string): number {
  if (e.kind !== 'expense' || !e.shared_with.includes(me)) return 0;
  const people = [...e.shared_with].sort();
  const total = pennies(e.amount);
  const share = Math.floor(total / people.length);
  const extra = people.indexOf(me) < total - share * people.length ? 1 : 0;
  return (share + extra) / 100;
}
