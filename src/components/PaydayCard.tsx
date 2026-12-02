import { useState } from 'react';
import { useData } from '../lib/data';
import { daysBetween, lastPayday, normalisePaydays, upcomingPaydays, type Payday } from '../lib/features';
import { fromISODate, money, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { useSafeToSpend, type SafeToSpend } from '../lib/safeSpend';
import { Icon, errorText, useToast } from './ui';

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * Countdown to the next payday (across every pay source), spend-per-day until then,
 * and a one-tap "Log it" for any expected pay that hasn't been entered.
 */
export function PaydayCard({ onSetup }: { onSetup: () => void }) {
  const [settings] = useMeta('payday', normalisePaydays);
  const { income, insert, sourceById } = useData();
  const safe = useSafeToSpend();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [why, setWhy] = useState(false);

  if (!settings.enabled || !settings.items.length) {
    return (
      <button type="button" className="card payday setup" onClick={onSetup}>
        <span className="payday-icon" aria-hidden="true"><Icon name="bills" size={19} /></span>
        <span className="row-main">
          <span className="row-title">When do you get paid?</span>
          <span className="row-sub">Add your paydays for a countdown and a daily budget</span>
        </span>
      </button>
    );
  }

  const t = today();
  const upcoming = upcomingPaydays(t, settings.items);
  const next = upcoming[0];
  const days = daysBetween(t, next.date);
  const name = (p: Payday) => (p.sourceId && sourceById.get(p.sourceId)?.name) || 'Pay';

  // Expected pay: a payday in the last 10 days with nothing like it logged.
  const expected = settings.items
    .filter((p) => p.amount > 0)
    .map((p) => ({ p, date: lastPayday(t, p) }))
    .filter(({ p, date }) => {
      const since = daysBetween(date, t);
      if (since < 0 || since > 10) return false;
      return !income.some(
        (i) => daysBetween(date, i.date) >= -4 && i.date <= t && (p.sourceId ? i.source_id === p.sourceId : true) && i.amount >= p.amount * 0.7,
      );
    });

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
    <section className="card payday">
      <div className="payday-row">
        <div className="payday-count">
          <span className="payday-days">{days === 0 ? 'Today' : days}</span>
          <span className="payday-unit">{days === 0 ? 'is payday' : days === 1 ? 'day to payday' : 'days to payday'}</span>
        </div>
        <div className="payday-budget">
          <span className="label">
            Safe to spend today <WhyToggle on={why} toggle={() => setWhy(!why)} />
          </span>
          <span className={`payday-perday ${safe.today < 0 ? 'spend-text' : ''}`}>{money(Math.max(0, safe.today))}</span>
          <span className="muted small">
            {name(next.p)} {dayFmt.format(fromISODate(next.date))}
          </span>
        </div>
      </div>
      {why && <SafeBreakdown safe={safe} />}
      {upcoming.length > 1 && (
        <ul className="payday-list">
          {upcoming.map(({ p, date }) => (
            <li key={p.id}>
              <span>{name(p)}</span>
              <span className="muted">
                {dayFmt.format(fromISODate(date))}
                {p.amount > 0 ? ` · ${money(p.amount)}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
      {expected.map(({ p, date }) => (
        <div key={p.id} className="expected">
          <span>
            Expecting <strong>{money(p.amount)}</strong> from {name(p)} on {dayFmt.format(fromISODate(date))}
          </span>
          <button type="button" className="btn primary small" disabled={busy === p.id} onClick={() => void logPay(p, date)}>
            Log it
          </button>
        </div>
      ))}
    </section>
  );
}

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

/** Shown when no paydays are set: the same figure, to the end of the budget month. */
export function SafeToSpendCard() {
  const safe = useSafeToSpend();
  const [why, setWhy] = useState(false);
  if (safe.left === 0 && safe.billsDue === 0) return null;
  return (
    <section className="card payday">
      <div className="payday-row">
        <div className="payday-budget" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
          <span className="label">
            Safe to spend today <WhyToggle on={why} toggle={() => setWhy(!why)} />
          </span>
          <span className={`payday-perday ${safe.today < 0 ? 'spend-text' : ''}`}>{money(Math.max(0, safe.today))}</span>
        </div>
      </div>
      {why && <SafeBreakdown safe={safe} />}
    </section>
  );
}

function WhyToggle({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <button type="button" className="why-btn" aria-expanded={on} onClick={toggle}>
      {on ? 'Hide' : 'How?'}
    </button>
  );
}
