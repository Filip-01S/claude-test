import { useMemo, useState } from 'react';
import { useData } from '../lib/data';
import { normalisePaydays, paydayIn } from '../lib/features';
import { forecast, type FlowEvent, type Forecast } from '../lib/forecast';
import { addDays, currentMonth, fromISODate, money, nextDueDate, shiftMonth, toISODate, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { useMonths } from '../lib/months';
import { canonicalName } from '../lib/defaults';
import { sameMerchant } from '../lib/bankImport';
import { totals as invoiceTotal, useInvoices } from '../lib/invoices';
import { useAccounts } from './NetWorth';
import { locale, t } from '../lib/i18n';
import { PremiumTeaser, usePremium } from '../lib/premium';

const HORIZON = 90;

export function useForecast(): (Forecast & { basis: 'accounts' | 'month'; dailySpend: number; events: FlowEvent[] }) | null {
  const { bills, expenses, categories } = useData();
  const [paydays] = useMeta('payday', normalisePaydays);
  const [accounts] = useAccounts();
  const { summary } = useMonths();
  const { invoices } = useInvoices();
  return useMemo(() => {
    const tday = today();
    const end = toISODate(addDays(fromISODate(tday), HORIZON));
    const events: FlowEvent[] = [];
    // Pay
    if (paydays.enabled)
      for (const p of paydays.items) {
        if (!(p.amount > 0)) continue;
        for (let m = 0; m <= 4; m++) {
          const d = paydayIn(shiftMonth(currentMonth(), m), p);
          if (d > tday && d <= end) events.push({ date: d, amount: p.amount, label: t('Pay') });
        }
      }
    // Invoices you've sent and are waiting on (overdue ones count as tomorrow)
    for (const inv of invoices) {
      if (inv.status !== 'sent') continue;
      const due = inv.due_date <= tday ? toISODate(addDays(fromISODate(tday), 1)) : inv.due_date;
      if (due <= end) events.push({ date: due, amount: invoiceTotal(inv).total, label: t('Invoice {0}', [inv.number]) });
    }
    // Bills (overdue ones count as due tomorrow)
    for (const b of bills) {
      let due = b.next_due < tday ? toISODate(addDays(fromISODate(tday), 1)) : b.next_due;
      for (let n = 0; due <= end && n < 60; n++) {
        if (due > tday) events.push({ date: due, amount: -b.amount, label: b.name });
        if (b.frequency === 'once') break;
        due = nextDueDate(due, b.frequency);
      }
    }
    // Everyday spending: last 90 days, minus anything that looks like a bill
    const from = toISODate(addDays(fromISODate(tday), -90));
    const billCat = new Set(categories.filter((c) => canonicalName(c.name) === 'bills').map((c) => c.id));
    const everyday = expenses.filter(
      (e) => e.date > from && e.date <= tday && !(e.category_id && billCat.has(e.category_id)) && !(e.note && bills.some((b) => sameMerchant(b.name, e.note!))),
    );
    const firstDate = everyday.reduce((m, e) => (e.date < m ? e.date : m), tday);
    const span = Math.max(14, Math.round((fromISODate(tday).getTime() - fromISODate(firstDate).getTime()) / 86_400_000));
    const dailySpend = everyday.reduce((s, e) => s + e.amount, 0) / span;
    // Start: current-account balances if you've added them, otherwise what's left this month
    const current = accounts.filter((a) => a.type === 'current');
    const basis: 'accounts' | 'month' = current.length ? 'accounts' : 'month';
    const start = current.length ? current.reduce((s, a) => s + a.balance, 0) : summary(currentMonth()).left;
    if (!events.length && !expenses.length) return null;
    return { ...forecast({ start, today: tday, days: HORIZON, dailySpend, events }), basis, dailySpend, events };
  }, [bills, expenses, categories, paydays, accounts, summary, invoices]);
}

const fmtDay = () => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' });

/** Small line chart of the next 90 days' balance, with a zero line. */
function ForecastChart({ f }: { f: Forecast }) {
  const W = 320, H = 110, P = 6;
  const vals = f.points.map((p) => p.balance);
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  const range = max - min || 1;
  const x = (i: number) => P + (i / (f.points.length - 1)) * (W - P * 2);
  const y = (v: number) => P + (1 - (v - min) / range) * (H - P * 2);
  const line = f.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ');
  const area = `${line} L${x(f.points.length - 1).toFixed(1)},${y(min).toFixed(1)} L${x(0).toFixed(1)},${y(min).toFixed(1)} Z`;
  const lowI = f.points.indexOf(f.low);
  return (
    <svg className="forecast-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Expected balance over the next 3 months')}>
      <path d={area} className="fc-area" />
      {min < 0 && <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} className="fc-zero" />}
      <path d={line} className={`fc-line${f.overdrawn ? ' neg' : ''}`} />
      <circle cx={x(lowI)} cy={y(f.low.balance)} r={3.5} className="fc-low" />
    </svg>
  );
}

export function ForecastCard() {
  const f = useForecast();
  const [open, setOpen] = useState(false);
  const { locked, enabled } = usePremium();
  if (!f || !enabled('forecast')) return null;
  if (locked('forecast')) return <PremiumTeaser feature="forecast" compact />;
  const fmt = fmtDay();
  const upcoming = [...f.events].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  return (
    <section className="card forecast">
      <div className="card-head">
        <h3>{t('Next 3 months')}</h3>
        <span className="muted small">{t('Ends around {0}', [money(f.end.balance)])}</span>
      </div>
      <ForecastChart f={f} />
      {f.overdrawn ? (
        <p className="forecast-msg bad">
          {t('Heads up: you could go overdrawn around {0} (about {1}). Move a bill, trim spending or add money before then.', [fmt.format(fromISODate(f.overdrawn.date)), money(f.low.balance)])}
        </p>
      ) : (
        <p className="forecast-msg">{t('Lowest point: {0} around {1}.', [money(f.low.balance), fmt.format(fromISODate(f.low.date))])}</p>
      )}
      <button type="button" className="link-btn small" onClick={() => setOpen(!open)} style={{ padding: 0 }}>
        {open ? t('Hide details') : t('How this is worked out')}
      </button>
      {open && (
        <div className="forecast-why">
          <p className="muted small">
            {f.basis === 'accounts'
              ? t('Starts from your current-account balances, adds expected pay, takes off bills on their due dates and everyday spending of about {0} a day.', [money(f.dailySpend)])
              : t('Starts from what’s left this month (add your current account under Net worth for a truer start), adds expected pay, takes off bills on their due dates and everyday spending of about {0} a day.', [money(f.dailySpend)])}
          </p>
          <ul className="list">
            {upcoming.map((e, i) => (
              <li key={i} className="row">
                <span className="row-main">
                  <span className="row-title">{e.label}</span>
                  <span className="row-sub">{fmt.format(fromISODate(e.date))}</span>
                </span>
                <span className={`row-amount ${e.amount > 0 ? 'income-text' : ''}`}>{e.amount > 0 ? `+${money(e.amount)}` : `−${money(-e.amount)}`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
