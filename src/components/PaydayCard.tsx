import { useState } from 'react';
import { useData } from '../lib/data';
import { daysBetween, lastPayday, normalisePaydays, upcomingPaydays, type Payday } from '../lib/features';
import { currentMonth, fromISODate, money, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { useMonths } from '../lib/months';
import { Icon, errorText, useToast } from './ui';

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * Countdown to the next payday (across every pay source), spend-per-day until then,
 * and a one-tap "Log it" for any expected pay that hasn't been entered.
 */
export function PaydayCard({ onSetup }: { onSetup: () => void }) {
  const [settings] = useMeta('payday', normalisePaydays);
  const { income, insert, sourceById } = useData();
  const { summary } = useMonths();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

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
  const left = summary(currentMonth()).left;
  const perDay = days > 0 ? left / days : left;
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
          <span className="label">{days > 0 ? 'You can spend' : 'Left this month'}</span>
          <span className={`payday-perday ${perDay < 0 ? 'spend-text' : ''}`}>
            {money(perDay)}
            {days > 0 && <small>/day</small>}
          </span>
          <span className="muted small">
            {money(left)} left · {name(next.p)} {dayFmt.format(fromISODate(next.date))}
          </span>
        </div>
      </div>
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
