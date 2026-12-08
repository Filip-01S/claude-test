import { useState } from 'react';
import { useData } from '../../lib/data';
import { useMeta } from '../../lib/meta';
import { coverMonths, emergencyTarget, normaliseEmergency, suggestedMonthly, type EmergencyPrefs } from '../../lib/emergencyFund';
import { currentMonth, money, parseAmount } from '../../lib/format';
import { t, tp, tx } from '../../lib/i18n';
import { Icon, errorText, useToast } from '../ui';

export function EmergencyFund() {
  const { bills, expenses, savings_goals, insert, update } = useData();
  const [p, setP] = useMeta('emergency_fund', normaliseEmergency);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = (x: Partial<EmergencyPrefs>) => setP({ ...p, ...x }).catch((e) => toast({ text: errorText(e), error: true }));
  const s = suggestedMonthly(bills, expenses, currentMonth());
  const monthly = p.monthly || s.total;
  const target = emergencyTarget(monthly, p.months);
  const goal = savings_goals.find((g) => g.id === p.goalId);
  const saved = goal?.saved_amount ?? 0;
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

  async function makeGoal() {
    setBusy(true);
    try {
      if (goal) {
        await update('savings_goals', goal.id, { target_amount: target });
        toast({ text: t('Goal target updated') });
      } else {
        const g = await insert('savings_goals', { name: t('Emergency fund'), target_amount: target, saved_amount: 0, target_date: null });
        await setP({ ...p, goalId: g.id });
        toast({ text: t('Emergency fund goal created') });
      }
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(false);
  }

  return (
    <div className="stack">
      <section className="card" id="emergency-target">
        <h3>{t('How much to keep aside')}</h3>
        <label className="field">
          <span>{t('Months to cover')}</span>
          <select value={p.months} onChange={(e) => save({ months: +e.target.value })}>
            {[1, 3, 6, 9, 12].map((n) => (
              <option key={n} value={n}>
                {tp(n, '{n} month', '{n} months')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('Essential costs a month (£)')}</span>
          <input inputMode="decimal" placeholder={s.total ? String(s.total) : '1200'} defaultValue={p.monthly || ''} onBlur={(e) => {
            const v = parseAmount(e.target.value);
            void save({ monthly: Number.isFinite(v) && v > 0 ? v : 0 });
          }} />
        </label>
        {!p.monthly && s.total > 0 && (
          <p className="muted small">{t('Suggested from your bills ({0} a month) and average spending ({1} a month). If your bills are also logged as spending, enter your own figure.', [money(s.bills), money(s.spending)])}</p>
        )}
        {monthly > 0 ? (
          <p className="refund-total">{tx('Aim for {0} – {1} of essentials.', [<strong>{money(target)}</strong>, tp(p.months, '{n} month', '{n} months')])}</p>
        ) : (
          <p className="muted small">{t('Add your bills or log some spending, or enter your monthly costs above.')}</p>
        )}
      </section>

      {target > 0 && (
        <section className="card" id="emergency-goal">
          {goal ? (
            <>
              <h3>{goal.name}</h3>
              <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <div className={`progress-fill${pct >= 100 ? ' done' : ''}`} style={{ width: `${pct}%` }} />
              </div>
              <p className="small">{t('{0} saved of {1}', [money(saved), money(target)])} · {tp(coverMonths(saved, monthly), 'enough for {n} month', 'enough for {n} months')}</p>
              {goal.target_amount !== target && (
                <button type="button" className="btn soft wide" disabled={busy} onClick={() => void makeGoal()}>
                  {t('Update the goal to {0}', [money(target)])}
                </button>
              )}
            </>
          ) : (
            <>
              <p className="small">{t('Track it as a savings goal so every top-up counts.')}</p>
              <button type="button" className="btn primary wide" id="make-emergency-goal" disabled={busy} onClick={() => void makeGoal()}>
                <Icon name="plus" size={18} /> {t('Create an emergency fund goal')}
              </button>
            </>
          )}
        </section>
      )}

      <section className="card">
        <h3>{t('Where to keep it')}</h3>
        <p className="small">{t('Somewhere separate but easy to reach: an easy-access savings account or a Cash ISA. Check the bank is covered by the FSCS – up to £120,000 per person, per bank.')}</p>
        <p className="muted small">{t('Start small – even one month of costs stops a surprise bill turning into debt.')}</p>
      </section>
    </div>
  );
}
