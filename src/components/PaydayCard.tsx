import { useState } from 'react';
import { useData } from '../lib/data';
import { daysBetween, lastPayday, nextPayday, normalisePayday } from '../lib/features';
import { currentMonth, fromISODate, money, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { useMonths } from '../lib/months';
import { errorText, useToast } from './ui';

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "12 days to payday · £214 left = £17.80/day", plus a one-tap log when expected pay hasn't been entered. */
export function PaydayCard({ onSetup }: { onSetup: () => void }) {
  const [payday] = useMeta('payday', normalisePayday);
  const { income, insert, sourceById } = useData();
  const { summary } = useMonths();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!payday.enabled) {
    return (
      <button type="button" className="card payday setup" onClick={onSetup}>
        <span className="payday-icon" aria-hidden="true">📅</span>
        <span className="row-main">
          <span className="row-title">Set your payday</span>
          <span className="row-sub">See a countdown and how much you can spend per day</span>
        </span>
      </button>
    );
  }

  const t = today();
  const next = nextPayday(t, payday);
  const days = daysBetween(t, next);
  const left = summary(currentMonth()).left;
  const perDay = days > 0 ? left / days : left;

  // Expected pay: the most recent payday was within the last 10 days but nothing like it was logged.
  const last = lastPayday(t, payday);
  const since = daysBetween(last, t);
  const logged = income.some(
    (i) =>
      daysBetween(last, i.date) >= -4 &&
      i.date <= t &&
      (payday.sourceId ? i.source_id === payday.sourceId : true) &&
      (payday.amount > 0 ? i.amount >= payday.amount * 0.7 : true),
  );
  const expected = payday.amount > 0 && since >= 0 && since <= 10 && !logged;

  async function logPay() {
    setBusy(true);
    try {
      await insert('income', { amount: payday.amount, date: last, source_id: payday.sourceId, note: 'Pay' });
      toast({ text: `Logged ${money(payday.amount)} pay` });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(false);
  }

  return (
    <section className="card payday">
      <div className="payday-row">
        <div className="payday-count">
          <span className="payday-days">{days === 0 ? 'Today' : days}</span>
          <span className="payday-unit">{days === 0 ? 'is payday 🎉' : days === 1 ? 'day to payday' : 'days to payday'}</span>
        </div>
        <div className="payday-budget">
          <span className="label">{days > 0 ? 'You can spend' : 'Left this month'}</span>
          <span className={`payday-perday ${perDay < 0 ? 'spend-text' : ''}`}>
            {money(perDay)}
            {days > 0 && <small>/day</small>}
          </span>
          <span className="muted small">{money(left)} left · paid {dayFmt.format(fromISODate(next))}</span>
        </div>
      </div>
      {expected && (
        <div className="expected">
          <span>
            Expecting <strong>{money(payday.amount)}</strong>
            {payday.sourceId && sourceById.get(payday.sourceId) ? ` from ${sourceById.get(payday.sourceId)!.name}` : ''} on{' '}
            {dayFmt.format(fromISODate(last))}
          </span>
          <button type="button" className="btn primary small" disabled={busy} onClick={() => void logPay()}>
            Log it
          </button>
        </div>
      )}
    </section>
  );
}
