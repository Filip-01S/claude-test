import { useMemo, useState } from 'react';
import { useData } from '../lib/data';
import { useMonths } from '../lib/months';
import { useTargets } from '../lib/targets';
import { useMeta } from '../lib/meta';
import { monthReview, reviewDue, type Review } from '../lib/review';
import { currentMonth, money, monthLabel, monthName, shiftMonth, today } from '../lib/format';
import { t, tx } from '../lib/i18n';
import { Icon, Sheet } from './ui';
import { LockBadge, usePremium } from '../lib/premium';

const seenKey = (raw: unknown) => (typeof raw === 'string' ? raw : null);

export function useMonthReview(month: string): Review {
  const { expenses, income } = useData();
  const { expenseMonth, incomeMonth } = useMonths();
  const { targets } = useTargets();
  return useMemo(
    () => monthReview({ month, expenses, income, expenseMonth, incomeMonth, budgets: targets.budgets, keepPct: targets.keepPct }),
    [month, expenses, income, expenseMonth, incomeMonth, targets],
  );
}

/** Home: "How did November go?" for the first 10 days of a new month. */
export function MonthReviewCard() {
  const last = shiftMonth(currentMonth(), -1);
  const { spendingRange } = useMonths();
  const [seen, setSeen] = useMeta('review_seen', seenKey);
  const review = useMonthReview(last);
  const [open, setOpen] = useState(false);
  const { locked, enabled } = usePremium();
  if (!enabled('month_review') || locked('month_review')) return null;
  if (!reviewDue(today(), spendingRange(currentMonth()).start, last, seen, review.spending > 0)) return null;
  const done = () => {
    setOpen(false);
    void setSeen(last).catch(() => {});
  };
  return (
    <>
      <button type="button" className="card save-nudge month-review-card" onClick={() => setOpen(true)}>
        <span className="idea-icon" aria-hidden="true"><Icon name="chart" size={19} /></span>
        <span className="row-main">
          <span className="row-title">{t('How did {0} go?', [monthName(last)])}</span>
          <span className="row-sub">{reviewHeadline(review)}</span>
        </span>
        <Icon name="right" size={18} />
      </button>
      {open && <MonthReviewSheet review={review} onClose={() => setOpen(false)} onDone={done} />}
    </>
  );
}

/** Months page: review any month. */
export function MonthReviewButton({ month }: { month: string }) {
  const review = useMonthReview(month);
  const [open, setOpen] = useState(false);
  const { locked, enabled, openUpgrade } = usePremium();
  if (!enabled('month_review') || (review.spending <= 0 && review.income <= 0)) return null;
  return (
    <>
      <button type="button" className="btn soft wide" onClick={() => (locked('month_review') ? openUpgrade('month_review') : setOpen(true))}>
        <Icon name="bulb" size={18} /> {t('Month review')} <LockBadge feature="month_review" />
      </button>
      {open && <MonthReviewSheet review={review} onClose={() => setOpen(false)} />}
    </>
  );
}

function reviewHeadline(r: Review): string {
  if (r.income > 0 && r.kept >= 0) return t('You kept {0} of what came in.', [money(r.kept)]);
  if (r.income > 0) return t('You spent {0} more than came in.', [money(-r.kept)]);
  return t('You spent {0}.', [money(r.spending)]);
}

function MonthReviewSheet({ review: r, onClose, onDone }: { review: Review; onClose: () => void; onDone?: () => void }) {
  const { categoryById } = useData();
  const name = (id: string) => (id ? categoryById.get(id)?.name : undefined) ?? t('Uncategorised');
  const diff = r.spending - r.prevSpending;

  let tip = '';
  if (r.tip.kind === 'over') tip = t('Try a weekly limit of {0} for {1} – that keeps it within budget.', [money(r.tip.weekly), name(r.tip.id)]);
  else if (r.tip.kind === 'rise') tip = t('{0} cost {1} more than usual. Worth a look before it becomes the new normal.', [name(r.tip.id), money(r.tip.extra)]);
  else if (r.tip.kind === 'kept') tip = t('You hit your saving aim. Move {0} into a goal so it doesn’t drift back into spending.', [money(r.tip.amount)]);
  else if (r.tip.kind === 'short') tip = t('You were {0} short of your saving aim. Setting budgets for your top categories is the quickest fix.', [money(r.tip.gap)]);

  return (
    <Sheet title={t('How did {0} go?', [monthName(r.month)])} onClose={onClose}>
      <div className="month-review">
        <div className="kpis">
          <div className="kpi">
            <span className="label">{t('Income')}</span>
            <span className="kpi-value income-text">{money(r.income)}</span>
          </div>
          <div className="kpi">
            <span className="label">{t('Spending')}</span>
            <span className="kpi-value spend-text">{money(r.spending)}</span>
          </div>
          <div className="kpi">
            <span className="label">{t('Kept')}</span>
            <span className={`kpi-value${r.kept < 0 ? ' spend-text' : ''}`}>{money(r.kept)}</span>
            {r.keptPct !== null && <span className="delta muted">{t('{0}% of income', [Math.round(r.keptPct)])}</span>}
          </div>
          <div className="kpi">
            <span className="label">{t('vs {0}', [monthLabel(shiftMonth(r.month, -1))])}</span>
            <span className={`kpi-value ${diff > 0 ? 'spend-text' : 'income-text'}`}>{r.prevSpending > 0 ? (diff > 0 ? '+' : '−') + money(Math.abs(diff)) : '–'}</span>
            <span className="delta muted">{t('spending')}</span>
          </div>
        </div>

        {r.best && (
          <p className="review-line good">
            👏 {tx('{0}: {1} less than usual.', [<strong>{name(r.best.id)}</strong>, money(r.best.usual - r.best.spent)])}
          </p>
        )}
        {r.over.map((o) => (
          <p key={o.id} className="review-line bad">
            {tx('{0}: {1} of a {2} budget.', [<strong>{name(o.id)}</strong>, money(o.spent), money(o.budget)])}
          </p>
        ))}

        {r.top.length > 0 && (
          <>
            <h3>{t('Where it went')}</h3>
            <ul className="review-top">
              {r.top.map((c) => (
                <li key={c.id}>
                  <span>{name(c.id)}</span>
                  <strong>{money(c.spent)}</strong>
                </li>
              ))}
            </ul>
          </>
        )}

        {tip && (
          <div className="review-tip">
            <Icon name="bulb" size={18} />
            <p>{tip}</p>
          </div>
        )}
        <button type="button" className="btn primary wide" onClick={onDone ?? onClose}>
          {t('Done')}
        </button>
      </div>
    </Sheet>
  );
}
