import { useState } from 'react';
import { useData } from '../lib/data';
import { daysBetween, lastPayday, normalisePaydays, type Payday } from '../lib/features';
import { fromISODate, money, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { type SafeToSpend } from '../lib/safeSpend';
import { Icon, errorText, useToast } from './ui';
import { t, tx, locale, tp } from '../lib/i18n';

const dayFmt = new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' });

export function SafeBreakdown({ safe }: { safe: SafeToSpend }) {
  const parts = [`${money(safe.left)} left`];
  if (safe.billsDue > 0) parts.push(t("− {0} bills due", [money(safe.billsDue)]));
  if (safe.keep > 0) parts.push(t("− {0} to keep", [money(safe.keep)]));
  const v = safe.variable;
  return (
    <>
      <p className="safe-line">
        {tx("{0} = {1} over {2}{3}", [parts.join(' '), <strong>{money(safe.pot)}</strong>, tp(safe.days, '{n} day', '{n} days'), safe.today < 0 && <span className="spend-text">{' '}{tx("· {0} over today's share", [money(-safe.today)])}</span>])}
      </p>
      {v && (
        <p className="safe-line muted" id="variable-income-line">
          {t("Planned on a cautious {0} this month ({1}). So far {2} has come in.", [
            money(v.planned),
            v.basis === 'lowest3' ? t("your lowest of the last 3 months") : v.basis === 'avg3' ? t("your average over 3 months") : t("your average over 6 months"),
            money(v.received),
          ])}
          {v.received > v.planned && ' ' + t("The extra {0} is a good start on a buffer for quieter months.", [money(v.received - v.planned)])}
        </p>
      )}
    </>
  );
}

export function ExpectedPay() {
  const [settings] = useMeta('payday', normalisePaydays);
  const { income, insert, sourceById } = useData();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (!settings.enabled) return null;
  const tt = today();
  const name = (p: Payday) => (p.sourceId && sourceById.get(p.sourceId)?.name) || 'pay';
  const expected = settings.items
    .filter((p) => p.amount > 0 && !p.auto)
    .map((p) => ({ p, date: lastPayday(tt, p) }))
    .filter(({ p, date }) => {
      const since = daysBetween(date, tt);
      if (since < 0 || since > 10) return false;
      return !income.some((i) => daysBetween(date, i.date) >= -4 && i.date <= tt && (p.sourceId ? i.source_id === p.sourceId : true) && i.amount >= p.amount * 0.7);
    });
  if (!expected.length) return null;
  async function logPay(p: Payday, date: string) {
    setBusy(p.id);
    try {
      await insert('income', { amount: p.amount, date, source_id: p.sourceId, note: 'Pay' });
      toast({ text: t("Logged {0} from {1}", [money(p.amount), name(p)]) });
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
            <span className="row-title">{tx("{0} from {1}", [money(p.amount), name(p)])}</span>
            <span className="row-sub">{tx("Expected {0} – not logged yet", [dayFmt.format(fromISODate(date))])}</span>
          </span>
          <button type="button" className="btn primary small" disabled={busy === p.id} onClick={() => void logPay(p, date)}>
            {t("Log it")}
          </button>
        </div>
      ))}
    </>
  );
}
