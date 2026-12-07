import { useMemo, useState } from 'react';
import { Empty, Icon, errorText, useToast } from '../components/ui';
import { useData } from '../lib/data';
import { currentMonth, shiftMonth, money, monthShort, parseAmount } from '../lib/format';
import { useMonths } from '../lib/months';
import { analyseSavings, type SavingsAnalysis } from '../lib/savings';
import { useTargets } from '../lib/targets';
import { Goals } from './Goals';
import { Tax } from './Tax';
import { DebtPlanner } from './Debt';
import { PremiumTeaser, usePremium, LockBadge } from '../lib/premium';
import { t, tx, tp } from '../lib/i18n';

type View = 'potential' | 'targets' | 'goals' | 'debt' | 'tax';

export function Savings() {
  const [view, setView] = useState<View>(() => {
    try {
      const v = localStorage.getItem('savings-view');
      return v === 'targets' || v === 'goals' || v === 'debt' || v === 'tax' ? v : 'potential';
    } catch {
      return 'potential';
    }
  });
  const pick = (v: View) => {
    setView(v);
    try {
      localStorage.setItem('savings-view', v);
    } catch {
      /* ignore */
    }
  };
  const analysis = useAnalysis();
  const { locked, enabled } = usePremium();
  const shown = (view === 'debt' && !enabled('debt')) || (view === 'tax' && !enabled('tax')) ? 'potential' : view;

  return (
    <div className="page">
      <div className="segmented savings-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={shown === 'potential'} className={shown === 'potential' ? 'on' : ''} onClick={() => pick('potential')}>
          {t("Potential")}
        </button>
        <button type="button" role="tab" aria-selected={shown === 'targets'} className={shown === 'targets' ? 'on' : ''} onClick={() => pick('targets')}>
          {t("Targets")}
        </button>
        <button type="button" role="tab" aria-selected={shown === 'goals'} className={shown === 'goals' ? 'on' : ''} onClick={() => pick('goals')}>
          {t("Goals")}
        </button>
        {enabled('debt') && (
          <button type="button" role="tab" aria-selected={shown === 'debt'} className={shown === 'debt' ? 'on' : ''} onClick={() => pick('debt')}>
            {t("Debt")}
            <LockBadge feature="debt" />
          </button>
        )}
        {enabled('tax') && (
          <button type="button" role="tab" aria-selected={shown === 'tax'} className={shown === 'tax' ? 'on' : ''} onClick={() => pick('tax')}>
            {t("Tax")}
            <LockBadge feature="tax" />
          </button>
        )}
      </div>
      {shown === 'potential' && <Potential a={analysis} onTargets={() => pick('targets')} />}
      {shown === 'targets' && <TargetsView a={analysis} />}
      {shown === 'goals' && <Goals embedded />}
      {shown === 'debt' && (locked('debt') ? <PremiumTeaser feature="debt" /> : <DebtPlanner onAddAccounts={() => pick('goals')} />)}
      {shown === 'tax' && (locked('tax') ? <PremiumTeaser feature="tax" /> : <Tax />)}
    </div>
  );
}

export function useAnalysis(): SavingsAnalysis {
  const { expenses, categories, bills } = useData();
  const { expenseMonth, summary, spendingRange } = useMonths();
  const { targets } = useTargets();
  return useMemo(
    () =>
      analyseSavings({
        expenses,
        categories,
        bills,
        month: currentMonth(),
        expenseMonth,
        summary,
        spendingRange,
        keepPct: targets.keepPct,
      }),
    [expenses, categories, bills, expenseMonth, summary, spendingRange, targets.keepPct],
  );
}

// ------------------------------------------------------------------ Potential

function Potential({ a, onTargets }: { a: SavingsAnalysis; onTargets: () => void }) {
  const { expenses } = useData();
  if (expenses.length < 3)
    return (
      <section className="card">
        <Empty icon="💡">{t("Once there are a few weeks of spending in here, this will show where money's going that you might not miss.")}</Empty>
      </section>
    );

  const based = a.refMonths.length === 1 && a.refMonths[0] === currentMonth() ? t("this month so far") : tp(a.refMonths.length, 'your last month ({list})', 'your last {n} months ({list})', { list: a.refMonths.map(monthShort).reverse().join(', ') });

  return (
    <>
      <section className="hero">
        <span className="label">{t("Room to save")}</span>
        <span className="hero-amount">{money(a.potentialMonthly)}<span className="per">{t("/month")}</span></span>
        <span className="hero-sub">{tx("Roughly {0} a year, going by {1}", [money(a.potentialMonthly * 12), based])}</span>
      </section>

      <div className="stats">
        <div className="stat">
          <span className="label">{t("Usual income")}</span>
          <span className="stat-value income-text">{money(a.avgIncome)}</span>
        </div>
        <div className="stat">
          <span className="label">{t("Usual spending")}</span>
          <span className="stat-value spend-text">{money(a.avgSpending)}</span>
        </div>
        <div className="stat">
          <span className="label">{t("You keep")}</span>
          <span className="stat-value">{a.keptPct === null ? '–' : `${Math.max(0, Math.round(a.keptPct))}%`}</span>
        </div>
      </div>

      <section className="card">
        <h3>{t("Ideas")}</h3>
        {a.suggestions.length ? (
          <ul className="ideas">
            {a.suggestions.map((s, i) => (
              <li key={s.id} className="idea">
                <span className="idea-n" aria-hidden="true">{i + 1}</span>
                <div className="idea-main">
                  <div className="idea-top">
                    <strong>{s.title}</strong>
                    {s.monthly > 0 && <span className="pill save">{tx("~{0}/mo", [money(s.monthly)])}</span>}
                  </div>
                  <p>{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="🌱">{t("Nothing jumps out – your spending's been steady. Targets will help keep it that way.")}</Empty>
        )}
        <p className="muted small disclaimer">{t("Estimates based only on what you've logged – general information, not financial advice.")}</p>
        <button type="button" className="btn soft wide" onClick={onTargets} style={{ marginTop: 12 }}>
          <Icon name="goals" size={18} />{' '}{t("Set spending targets")}
        </button>
      </section>

    </>
  );
}

// ------------------------------------------------------------------ Targets

function TargetsView({ a }: { a: SavingsAnalysis }) {
  const { categories, categoryColor, expenses } = useData();
  const { summary, expenseMonth } = useMonths();
  const { targets, setTargets } = useTargets();
  const toast = useToast();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const stats = new Map(a.categories.map((c) => [c.id, c]));
  const month = currentMonth();
  const now = summary(month);
  // Last month's spending per category, for carrying unspent targets over.
  const lastMonth = shiftMonth(month, -1);
  const lastSpent = new Map<string, number>();
  for (const e of expenses) if (e.category_id && expenseMonth(e) === lastMonth) lastSpent.set(e.category_id, (lastSpent.get(e.category_id) ?? 0) + e.amount);
  const carriedFor = (id: string) => (targets.rollover && targets.budgets[id] ? Math.round((targets.budgets[id] - (lastSpent.get(id) ?? 0)) * 100) / 100 : 0);

  async function save(next: typeof targets, msg = t("Saved")) {
    try {
      await setTargets(next);
      toast({ text: msg });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
  }

  function commit(id: string) {
    if (!(id in draft)) return;
    const v = draft[id].trim() === '' ? 0 : parseAmount(draft[id]);
    setDraft((d) => {
      const n = { ...d };
      delete n[id];
      return n;
    });
    if (!Number.isFinite(v) || v < 0) return toast({ text: t("Enter an amount in £"), error: true });
    const budgets = { ...targets.budgets };
    if (v > 0) budgets[id] = v;
    else delete budgets[id];
    if (budgets[id] === targets.budgets[id]) return;
    void save({ ...targets, budgets });
  }

  function applySuggested(overwrite: boolean) {
    const budgets = { ...targets.budgets };
    for (const c of a.categories) if (c.id && c.suggestedTarget > 0 && (overwrite || !budgets[c.id])) budgets[c.id] = c.suggestedTarget;
    void save({ ...targets, budgets }, t("Targets set from your spending"));
  }

  const totalTargets = Object.entries(targets.budgets)
    .filter(([id]) => categories.some((c) => c.id === id))
    .reduce((s, [, v]) => s + v, 0);
  const keepGoal = (now.income * targets.keepPct) / 100;
  const keptSoFar = now.income - now.spending;
  const hasSuggestions = a.categories.some((c) => c.suggestedTarget > 0);

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h3>{t("Keep from each month's income")}</h3>
          <select
            className="keep-select"
            value={targets.keepPct}
            aria-label={t("Target share of income to keep")}
            onChange={(e) => void save({ ...targets, keepPct: Number(e.target.value) })}
          >
            {[0, 5, 10, 15, 20, 25, 30, 40, 50].map((p) => (
              <option key={p} value={p}>
                {p}%
              </option>
            ))}
          </select>
        </div>
        {now.income > 0 ? (
          <>
            <div className="target-line">
              <span>
                {tx("Kept so far: {0}", [<strong className={keptSoFar >= keepGoal ? 'income-text' : ''}>{money(keptSoFar)}</strong>])}
              </span>
              <span className="muted">{tx("goal {0}", [money(keepGoal)])}</span>
            </div>
            <div className="progress">
              <div className={`progress-fill${keptSoFar >= keepGoal ? ' done' : ''}`} style={{ width: `${keepGoal > 0 ? Math.min(100, Math.max(0, (keptSoFar / keepGoal) * 100)) : 100}%` }} />
            </div>
          </>
        ) : (
          <p className="muted small" style={{ margin: 0 }}>{t("Log this month's income to track this.")}</p>
        )}
        {a.avgIncome > 0 && totalTargets > 0 && (
          <p className="muted small" style={{ margin: '8px 0 0' }}>
            {t(
              totalTargets <= a.avgIncome * (1 - targets.keepPct / 100)
                ? 'Your category targets add up to {0} – within what leaves {1}% of your usual income ({2}).'
                : 'Your category targets add up to {0} – more than what leaves {1}% of your usual income ({2}).',
              [money(totalTargets), targets.keepPct, money(a.avgIncome * (1 - targets.keepPct / 100))],
            )}
          </p>
        )}
      </section>

      {hasSuggestions && (
        <div className="row-2">
          <button type="button" className="btn soft" onClick={() => applySuggested(false)}>
            {t("Fill in suggestions")}
          </button>
          <button type="button" className="btn ghost" onClick={() => applySuggested(true)}>
            {t("Reset all to suggested")}
          </button>
        </div>
      )}

      <section className="card">
        <div className="card-head">
          <h3>{t("Monthly spending targets")}</h3>
        </div>
        <p className="muted small" style={{ marginTop: -6 }}>{t("Set a limit per category. Suggestions are based on your usual spending (20% lower for nice-to-haves).")}</p>
        <div className="setting-row" style={{ margin: '4px 0 10px' }}>
          <div className="text">
            <strong>{t("Carry over what's left")}</strong>
            <span className="muted small">{t("Unspent target money from last month adds to this month's – and overspending takes from it.")}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={targets.rollover}
            aria-label={t("Carry over unspent targets")}
            className={`switch${targets.rollover ? ' on' : ''}`}
            onClick={() => void save({ ...targets, rollover: !targets.rollover }, targets.rollover ? t("Carry-over off") : t("Carry-over on"))}
          />
        </div>
        <ul className="targets">
          {categories.map((c) => {
            const st = stats.get(c.id);
            const spent = st?.current ?? 0;
            const base = targets.budgets[c.id] ?? 0;
            const carried = carriedFor(c.id);
            const target = base > 0 ? Math.max(0, base + carried) : 0;
            const pct = target > 0 ? (spent / target) * 100 : 0;
            const level = target <= 0 ? '' : pct >= 100 ? 'over' : pct >= 80 ? 'near' : 'ok';
            // Only project once a third of the month has gone – early extrapolations are wild.
            const projectedOver = a.monthFraction >= 0.33 && target > 0 && st && st.projected > target * 1.05 && spent < target;
            return (
              <li key={c.id} className={`target ${level}`}>
                <div className="target-top">
                  <span className="row-icon sm" style={{ ['--cat' as string]: categoryColor(c.id) }}>{c.emoji ?? '•'}</span>
                  <span className="target-name">{c.name}</span>
                  <label className="target-input">
                    <span>£</span>
                    <input
                      inputMode="decimal"
                      placeholder={st?.suggestedTarget ? String(st.suggestedTarget) : '–'}
                      aria-label={t("Monthly target for {0}", [c.name])}
                      value={draft[c.id] ?? (base > 0 ? String(base) : '')}
                      onChange={(e) => setDraft((d) => ({ ...d, [c.id]: e.target.value }))}
                      onBlur={() => commit(c.id)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                    />
                  </label>
                </div>
                {target > 0 ? (
                  <>
                    <div className="cat-bar-track">
                      <div className="cat-bar-fill" style={{ width: `${Math.min(100, pct)}%`, background: level === 'over' ? 'var(--spend)' : level === 'near' ? 'var(--warn)' : 'var(--income)' }} />
                    </div>
                    <div className="cat-bar-meta">
                      <span>
                        {tx("{0} of {1}{2}", [money(spent), money(target), carried !== 0 && <span className="muted">{' '}{tx("({0}{1} from last month)", [carried > 0 ? '+' : '−', money(Math.abs(carried))])}</span>])}
                      </span>
                      <span className={level === 'over' ? 'spend-text' : projectedOver ? 'warn-text' : ''}>
                        {level === 'over' ? `${money(spent - target)} over` : projectedOver ? t("on track for {0}", [money(st!.projected)]) : `${money(target - spent)} left`}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="cat-bar-meta">
                    <span>{tx("{0} this month", [money(spent)])}</span>
                    <span>{st && st.avg > 0 ? `usually ${money(st.avg)}` : t("no target")}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
