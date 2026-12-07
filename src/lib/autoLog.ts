/**
 * Automatic entries: bills marked "log automatically" become spending on their due
 * date, and paydays marked "log automatically" become income. Runs when the app
 * opens. Each entry gets an id derived from (bill or payday, date), so if two
 * devices do it at once the database keeps just one copy.
 */
import { useEffect, useRef } from 'react';
import { useData } from './data';
import { normalisePaydays, paydayIn, type PaydaySettings } from './features';
import { addDays, fromISODate, nextDueDate, toISODate, today } from './format';
import { useMeta } from './meta';
import { isBigBill, normaliseBillsPot } from './billsPot';
import { useToast } from '../components/ui';
import { usePremium } from './premium';
import { t, tp } from './i18n';
import { canonicalName } from './defaults';

export const normaliseAutoBills = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, 200) : []);

/** Deterministic UUID (v5-style) from a string, so the same bill + date always gets the same id. */
export async function stableId(input: string): Promise<string> {
  const buf = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`quid:${input}`))).slice(0, 16);
  buf[6] = (buf[6] & 0x0f) | 0x50;
  buf[8] = (buf[8] & 0x3f) | 0x80;
  const h = [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const isDuplicate = (e: unknown) => (e as { code?: string })?.code === '23505';

/** Paydays falling in [from, to] for one payday rule. */
export function paydaysBetween(from: string, to: string, p: Parameters<typeof paydayIn>[1]): string[] {
  const out: string[] = [];
  let d = fromISODate(`${from.slice(0, 7)}-01`);
  for (let i = 0; i < 24; i++) {
    const ym = toISODate(d).slice(0, 7);
    const pd = paydayIn(ym, p);
    if (pd > to) break;
    if (pd >= from) out.push(pd);
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  }
  return out;
}

export function useAutoLog() {
  const data = useData();
  const [autoBills] = useMeta('auto_bills', normaliseAutoBills);
  const [paydays, setPaydays] = useMeta('payday', normalisePaydays);
  const [pot, setPot] = useMeta('bills_pot', normaliseBillsPot);
  const toast = useToast();
  const ran = useRef(false);
  const { locked, enabled, ready } = usePremium();

  useEffect(() => {
    if (ran.current || data.loading || data.error) return;
    if (!ready || locked('auto_entries') || !enabled('auto_entries')) return;
    ran.current = true;
    void (async () => {
      const tt = today();
      let logged = 0;
      try {
        // ---- bills
        const potMoves: { id: string; date: string; amount: number; note: string }[] = [];
        const billsCat = data.categories.find((c) => canonicalName(c.name) === 'bills')?.id ?? null;
        for (const b of data.bills) {
          if (!autoBills.includes(b.id) || b.next_due > tt) continue;
          let due = b.next_due;
          for (let n = 0; due <= tt && n < 24; n++) {
            const id = await stableId(`bill:${b.id}:${due}`);
            try {
              await data.insert('expenses', { id, amount: b.amount, date: due, category_id: b.category_id ?? billsCat, note: b.name });
              logged++;
              if (pot.enabled && isBigBill(b)) potMoves.push({ id: `auto-${id}`, date: due, amount: -b.amount, note: b.name });
            } catch (e) {
              if (!isDuplicate(e)) throw e;
            }
            if (b.frequency === 'once') break;
            due = nextDueDate(due, b.frequency);
          }
          if (b.frequency === 'once') await data.remove('bills', b.id);
          else await data.update('bills', b.id, { next_due: due });
        }

        if (potMoves.length) await setPot({ ...pot, moves: [...pot.moves, ...potMoves] });

        // ---- paydays
        if (paydays.enabled) {
          let changed = false;
          const items = [];
          for (const p of paydays.items) {
            if (!p.auto || !(p.amount > 0) || !p.autoFrom || p.autoFrom > tt) {
              items.push(p);
              continue;
            }
            for (const date of paydaysBetween(p.autoFrom, tt, p)) {
              const id = await stableId(`pay:${p.id}:${date}`);
              try {
                await data.insert('income', { id, amount: p.amount, date, source_id: p.sourceId, note: 'Pay' });
                logged++;
              } catch (e) {
                if (!isDuplicate(e)) throw e;
              }
            }
            items.push({ ...p, autoFrom: toISODate(addDays(fromISODate(tt), 1)) });
            changed = true;
          }
          if (changed) await setPaydays({ ...paydays, items } as PaydaySettings);
        }
        if (logged) toast({ text: tp(logged, 'Logged {n} automatic entry', 'Logged {n} automatic entries') });
      } catch (e) {
        toast({ text: t("Couldn't add automatic entries: {0}", [(e as Error)?.message ?? e]), error: true });
      }
    })();
  }, [data, autoBills, paydays, setPaydays, pot, setPot, toast, ready, locked]);
}
