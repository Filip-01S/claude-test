import { useState } from 'react';
import { Empty, errorText, useToast } from '../components/ui';
import { useAccounts } from '../components/NetWorth';
import { ACCOUNT_TYPES, type Account } from '../lib/features';
import { minimumsTotal, simulate, type Debt, type Strategy } from '../lib/debt';
import { money, parseAmount, today } from '../lib/format';
import { num, useMeta } from '../lib/meta';
import { locale, t, tp } from '../lib/i18n';

const normalisePlan = (raw: unknown) => ({ monthly: num((raw as { monthly?: unknown })?.monthly, 0, 0, 1e6) });

function debtFreeDate(months: number) {
  const d = new Date(today());
  d.setMonth(d.getMonth() + months);
  return new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(d);
}

/** Pay off credit cards and loans: smallest first vs highest interest first. */
export function DebtPlanner({ onAddAccounts }: { onAddAccounts?: () => void }) {
  const [accounts, setAccounts] = useAccounts();
  const [plan, setPlan] = useMeta('debt_plan', normalisePlan);
  const toast = useToast();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const owed = accounts.filter((a) => ACCOUNT_TYPES[a.type].owed && Math.abs(a.balance) > 0);
  const debts: Debt[] = owed.map((a) => ({ id: a.id, name: a.name, balance: Math.abs(a.balance), apr: a.apr ?? 0, minPayment: a.minPayment ?? 0 }));
  const mins = minimumsTotal(debts);
  const monthly = Math.max(plan.monthly, mins);
  const total = debts.reduce((s, d) => s + d.balance, 0);

  const saveAccount = (id: string, patch: Partial<Account>) =>
    setAccounts(accounts.map((a) => (a.id === id ? { ...a, ...patch } : a))).catch((e) => toast({ text: errorText(e), error: true }));
  const commit = (key: string, apply: (v: number) => void) => {
    if (!(key in draft)) return;
    const v = draft[key].trim() ? parseAmount(draft[key].replace('%', '')) : 0;
    setDraft((d) => {
      const n = { ...d };
      delete n[key];
      return n;
    });
    if (Number.isFinite(v) && v >= 0) apply(v);
  };
  const field = (key: string, value: number | undefined, label: string, apply: (v: number) => void, suffix = '') => (
    <label className="debt-field">
      <span>{label}</span>
      <input
        inputMode="decimal"
        aria-label={label}
        placeholder="0"
        value={draft[key] ?? (value ? String(value) : '')}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        onBlur={() => commit(key, apply)}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      {suffix && <em>{suffix}</em>}
    </label>
  );

  if (!owed.length)
    return (
      <section className="card">
        <h3>{t('Debt payoff planner')}</h3>
        <Empty>{t('Add your credit cards and loans as accounts (with what you owe) and Kasa will plan the fastest, cheapest way to clear them.')}</Empty>
        {onAddAccounts && (
          <button type="button" className="btn soft wide" onClick={onAddAccounts} style={{ marginTop: 10 }}>
            {t('Add accounts')}
          </button>
        )}
      </section>
    );

  const missing = debts.some((d) => !d.minPayment);
  const snow = simulate(debts, monthly, 'snowball');
  const ava = simulate(debts, monthly, 'avalanche');
  // Only crown a winner when one order is genuinely better.
  const best: Strategy | null =
    ava.months !== null && (snow.months === null || ava.totalInterest < snow.totalInterest - 0.5 || ava.months < snow.months)
      ? 'avalanche'
      : snow.months !== null && (ava.months === null || snow.months < ava.months)
        ? 'snowball'
        : null;
  const saving = Math.max(0, snow.totalInterest - ava.totalInterest);

  const Result = ({ s, r }: { s: Strategy; r: ReturnType<typeof simulate> }) => (
    <div className={`debt-result${s === best ? ' best' : ''}`}>
      <div className="debt-result-head">
        <strong>{s === 'snowball' ? t('Smallest first') : t('Highest interest first')}</strong>
        {s === best && <span className="pill ok">{t('Best')}</span>}
      </div>
      {r.months === null ? (
        <p className="spend-text small">{t("This doesn't cover the interest – pay more each month to clear these debts.")}</p>
      ) : (
        <>
          <span className="debt-date">{debtFreeDate(r.months)}</span>
          <span className="muted small">{t('{0} · {1} interest', [tp(r.months, '{n} month', '{n} months'), money(r.totalInterest)])}</span>
          <ol className="debt-order">
            {r.order.map((o) => (
              <li key={o.id}>
                {o.name} <span className="muted">· {debtFreeDate(o.month)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h3>{t('Your debts')}</h3>
          <span className="muted small">{money(total)}</span>
        </div>
        <ul className="list">
          {owed.map((a) => (
            <li key={a.id} className="debt-row">
              <div className="debt-name">
                <span className="row-title">{a.name}</span>
                <span className="row-sub">{money(Math.abs(a.balance))}</span>
              </div>
              <div className="debt-inputs">
                {field(`apr-${a.id}`, a.apr, t('Interest (APR)'), (v) => void saveAccount(a.id, { apr: Math.min(100, v) }), '%')}
                {field(`min-${a.id}`, a.minPayment, t('Minimum / month'), (v) => void saveAccount(a.id, { minPayment: v }), '£')}
              </div>
            </li>
          ))}
        </ul>
        {missing && <p className="warn-text small" style={{ margin: '8px 0 0' }}>{t('Add the minimum payment for each debt – it’s on your statement.')}</p>}
      </section>

      <section className="card">
        <h3>{t('How much can you pay each month?')}</h3>
        <p className="muted small" style={{ marginTop: -4 }}>{t('Minimums add up to {0}. Anything more clears debt faster.', [money(mins)])}</p>
        {field('plan', plan.monthly || undefined, t('Monthly payment towards debts'), (v) => void setPlan({ monthly: v }), '£')}
        {plan.monthly > 0 && plan.monthly < mins && <p className="warn-text small">{t('That’s less than the minimums, so the plan uses {0}.', [money(mins)])}</p>}
      </section>

      <div className="debt-compare">
        <Result s="avalanche" r={ava} />
        <Result s="snowball" r={snow} />
      </div>
      <p className="muted small center">
        {saving >= 1
          ? t('Highest interest first saves {0} in interest. Smallest first gives quicker wins if that keeps you going.', [money(saving)])
          : t('Both orders cost about the same here – pick whichever keeps you motivated.')}{' '}
        {t('Estimates only, assuming rates stay the same and no new borrowing.')}
      </p>
    </>
  );
}
