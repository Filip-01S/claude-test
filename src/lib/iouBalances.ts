/** IOU sums, kept apart from the data layer so they're easy to test. */
export type IouDirection = 'owed_to_me' | 'i_owe';
export interface Iou {
  id: string;
  person: string;
  amount: number;
  direction: IouDirection;
  date: string;
  note: string | null;
  settled_on: string | null;
  created_at: string;
}

export interface PersonBalance {
  person: string; // as first written
  key: string; // case-insensitive grouping key
  /** Positive: they owe you. Negative: you owe them. */
  net: number;
  open: Iou[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export const personKey = (name: string) => name.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
const signed = (i: Iou) => (i.direction === 'owed_to_me' ? i.amount : -i.amount);

/** Open (unsettled) IOUs per person, biggest balance first. */
export function balances(ious: Iou[]): PersonBalance[] {
  const map = new Map<string, PersonBalance>();
  for (const i of ious) {
    if (i.settled_on) continue;
    const key = personKey(i.person);
    const b = map.get(key) ?? { person: i.person.trim(), key, net: 0, open: [] };
    b.net = r2(b.net + signed(i));
    b.open.push(i);
    map.set(key, b);
  }
  return [...map.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net) || a.person.localeCompare(b.person));
}

export function totalsOf(ious: Iou[]): { owedToMe: number; iOwe: number } {
  let owedToMe = 0, iOwe = 0;
  for (const b of balances(ious)) {
    if (b.net > 0) owedToMe += b.net;
    else iOwe -= b.net;
  }
  return { owedToMe: r2(owedToMe), iOwe: r2(iOwe) };
}

/** Each person's share when a bill is split evenly (you included), rounded down to the penny. */
export function splitShare(total: number, people: number): number {
  if (!(total > 0) || !(people >= 2)) return 0;
  return Math.floor((total / people) * 100) / 100;
}

/** Names you've used before, most recent first (for suggestions). */
export function knownPeople(ious: Iou[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const i of [...ious].sort((a, b) => b.date.localeCompare(a.date))) {
    const k = personKey(i.person);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(i.person.trim());
    }
  }
  return out;
}
