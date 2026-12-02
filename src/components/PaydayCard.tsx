import { useState } from 'react';
import { useData } from '../lib/data';
import { daysBetween, lastPayday, normalisePaydays, type Payday } from '../lib/features';
import { fromISODate, money, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { type SafeToSpend } from '../lib/safeSpend';
import { Icon, errorText, useToast } from './ui';

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** One line explaining where "safe to spend" comes from. */
export function SafeBreakdown({ safe }: { safe: SafeToSpend }) {
  const parts = [`${money(safe.left)} left`];
  if (safe.billsDue > 0) parts.push(`− ${money(safe.billsDue)} bills due`);
  if (safe.keep > 0) parts.push(`− ${money(safe.keep)} to keep`);
  return (
    <p className="safe-line">
      {parts.join(' ')} = <strong>{money(safe.pot)}</strong> over {safe.days} {safe.days === 1 ? 'day' : 'days'}
      {safe.today < 0 && <span className="spend-text"> · {money(-safe.today)} over today's share</span>}
    </p>
  );
}

/** "Expecting £X from Salary – Log it" for recent paydays with nothing logged. */
export function ExpectedPay() {
  const [settings] = useMeta('payday', normalisePaydays);
  const { income, insert, sourceById } = useData();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (!settings.enabled) return null;
  const t = today();
  const name = (p: Payday) => (p.sourceId && sourceById.get(p.sourceId)?.name) || 'pay';
  const expected = settings.items
    .filter((p) => p.amount > 0 && !p.auto)
    .map((p) => ({ p, date: lastPayday(t, p) }))
    .filter(({ p, date }) => {
      const since = daysBetween(date, t);
      if (since < 0 || since > 10) return false;
      return !income.some((i) => daysBetween(date, i.date) >= -4 && i.date <= t && (p.sourceId ? i.source_id === p.sourceId : true) && i.amount >= p.amount * 0.7);
    });
  if (!expected.length) return null;
  async function logPay(p: Payday, date: string) {
    setBusy(p.id);
    try {
      await insert('income', { amount: p.amount, date, source_id: p.sourceId, note: 'Pay' });
      toast({ text: `Logged ${money(p.amount)} from ${name(p)}` });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(null);
  }
  return (
    <>
      {expected.map(({ p, date }) => (
        <div key={p.id} className="card slim-row">
          <span className="slim-icon income" aria-hidden="true"><Icon name="income" size={17} /></span>
          <span className="row-main">
            <span className="row-title">{money(p.amount)} from {name(p)}</span>
            <span className="row-sub">Expected {dayFmt.format(fromISODate(date))} – not logged yet</span>
          </span>
          <button type="button" className="btn primary small" disabled={busy === p.id} onClick={() => void logPay(p, date)}>
            Log it
          </button>
        </div>
      ))}
    </>
  );
}
