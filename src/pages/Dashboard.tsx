import { useMemo, useState } from 'react';
import { Donut, IncomeSpendBars } from '../components/Charts';
import { Empty, Icon } from '../components/ui';
import { useData } from '../lib/data';
import { useMonths } from '../lib/months';
import {
  currentMonth,
  daysUntil,
  friendlyDate,
  lastDayOfMonth,
  money,
  monthLabel,
  monthShort,
  nextDueDate,
  shiftMonth,
} from '../lib/format';
import { BillRow } from './Bills';
import { useAnalysis } from './Savings';
import { PaydayCard, SafeToSpendCard } from '../components/PaydayCard';
import { normalisePaydays } from '../lib/features';
import { useMeta } from '../lib/meta';
import { Streaks } from '../components/Streaks';
import { NetWorthCard } from '../components/NetWorth';
import { BackupNudge } from '../components/BackupNudge';

export function Dashboard({
  onOpenBills,
  onOpenSpending,
  onOpenMonths,
  onOpenSavings,
  onOpenSettings,
}: {
  onOpenBills: () => void;
  onOpenSpending: () => void;
  onOpenMonths: () => void;
  onOpenSavings: () => void;
  onOpenSettings: () => void;
}) {
  const savings = useAnalysis();
  const [paydays] = useMeta('payday', normalisePaydays);
  const { expenses, bills, categories, categoryById, categoryColor, savings_goals } = useData();
  const { summary, expenseMonth, prefs } = useMonths();
  const [month, setMonth] = useState(currentMonth());
  const isCurrent = month === currentMonth();

  const stats = useMemo(() => {
    const sum = summary(month);
    const inc = sum.income;
    const out = sum.spending;

    // Start with every category at £0 so none go missing from the breakdown.
    const byCat = new Map<string, { label: string; value: number; color: string }>(
      categories.map((c) => [c.id, { label: c.name, value: 0, color: categoryColor(c.id) }]),
    );
    for (const e of expenses) {
      if (expenseMonth(e) !== month) continue;
      const key = e.category_id ?? 'none';
      const cur = byCat.get(key) ?? {
        label: (e.category_id && categoryById.get(e.category_id)?.name) || 'Uncategorised',
        value: 0,
        color: categoryColor(e.category_id),
      };
      cur.value += e.amount;
      byCat.set(key, cur);
    }

    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
    const bars = months.map((m) => {
      const ms = summary(m);
      return { label: monthShort(m), income: ms.income, spending: ms.spending };
    });

    // Bills still to pay before the end of this month (incl. overdue), counting repeats of weekly bills.
    let billsLeft = 0;
    if (month === currentMonth()) {
      const end = lastDayOfMonth(month);
      for (const b of bills) {
        let due = b.next_due;
        for (let n = 0; due <= end && n < 60; n++) {
          billsLeft += b.amount;
          if (b.frequency === 'once') break;
          due = nextDueDate(due, b.frequency);
        }
      }
    }

    return { inc, out, carried: sum.carriedIn, left: sum.left, byCat: [...byCat.values()], bars, billsLeft };
  }, [summary, expenses, expenseMonth, bills, month, categories, categoryById, categoryColor]);

  const upcoming = bills.filter((b) => daysUntil(b.next_due) <= 30).slice(0, 5);
  const saved = savings_goals.reduce((s, g) => s + g.saved_amount, 0);
  const spentPct = stats.inc > 0 ? (stats.out / stats.inc) * 100 : stats.out > 0 ? 100 : 0;

  return (
    <div className="page">
      <div className="dash">
        <div className="dash-col dash-left">
          <section className="hero a-hero">
            <div className="hero-top">
              <span className="label">{isCurrent ? 'Left this month' : `Left in ${monthShort(month)}`}</span>
              <div className="month-switch">
                <button type="button" className="arrow" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
                  <Icon name="left" size={18} />
                </button>
                <button type="button" className="name" onClick={() => setMonth(currentMonth())} title="Back to this month">
                  {monthLabel(month)}
                </button>
                <button type="button" className="arrow" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>
                  <Icon name="right" size={18} />
                </button>
              </div>
            </div>
            <span className="hero-amount">{money(stats.left)}</span>
            {prefs.carryOver && Math.abs(stats.carried) >= 0.005 && (
              <span className="hero-sub carry">
                {stats.carried >= 0 ? 'Includes ' : 'After '}
                {money(Math.abs(stats.carried))} {stats.carried >= 0 ? 'carried over' : 'overspent'} from earlier months
              </span>
            )}
            <span className="hero-sub">
              {stats.billsLeft > 0
                ? `${money(stats.left - stats.billsLeft)} after ${money(stats.billsLeft)} of bills still due`
                : stats.inc === 0 && stats.out === 0
                  ? 'Nothing in yet – add something with +'
                  : 'No more bills due this month'}
            </span>
            <div className="hero-bar">
              <div className="track">
                <div className={`fill${spentPct > 100 ? ' over' : ''}`} style={{ width: `${Math.min(100, spentPct)}%` }} />
              </div>
              <div className="caption">
                <span>Spent {Math.round(spentPct)}% of income</span>
                <span>{money(stats.out)} of {money(stats.inc)}</span>
              </div>
            </div>
          </section>

          <div className="a-backup">
            <BackupNudge />
          </div>

          <div className="a-payday">
            {isCurrent && !(paydays.enabled && paydays.items.length) && <SafeToSpendCard />}
            <PaydayCard
              onSetup={() => {
                onOpenSettings();
                setTimeout(() => document.getElementById('payday-settings')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
              }}
            />
          </div>

          <div className="stats a-stats">
            <div className="stat">
              <span className="label">Income</span>
              <span className="stat-value income-text">{money(stats.inc)}</span>
            </div>
            <div className="stat">
              <span className="label">Spending</span>
              <span className="stat-value spend-text">{money(stats.out)}</span>
            </div>
            <div className="stat">
              <span className="label">Saved</span>
              <span className="stat-value">{money(saved)}</span>
            </div>
          </div>

          <div className="a-streaks">
            <Streaks />
          </div>

          {savings.potentialMonthly >= 5 && expenses.length >= 3 && (
            <button type="button" className="card save-nudge a-nudge" onClick={onOpenSavings}>
              <span className="idea-icon" aria-hidden="true"><Icon name="bulb" size={19} /></span>
              <span className="row-main">
                <span className="row-title">About {money(savings.potentialMonthly)} a month to be found</span>
                <span className="row-sub">{savings.suggestions[0]?.title ?? 'Have a look'}</span>
              </span>
              <Icon name="right" size={18} />
            </button>
          )}

          <section className="card a-trend">
            <div className="card-head">
              <h3>Income vs spending</h3>
              <button type="button" className="link-btn" onClick={onOpenMonths}>
                Monthly analytics
              </button>
            </div>
            <IncomeSpendBars data={stats.bars} />
          </section>
        </div>
        <div className="dash-col dash-right">
          <section className="card a-bills">
            <div className="card-head">
              <h3>Upcoming bills</h3>
              <button type="button" className="link-btn" onClick={onOpenBills}>
                See all
              </button>
            </div>
            {upcoming.length ? (
              <ul className="list">
                {upcoming.map((b) => (
                  <BillRow key={b.id} bill={b} compact />
                ))}
              </ul>
            ) : (
              <Empty icon="🗓️">Nothing due in the next 30 days.</Empty>
            )}
          </section>

          <div className="a-worth">
            <NetWorthCard />
          </div>

          <section className="card a-cats">
            <h3>Spending by category</h3>
            {stats.byCat.some((c) => c.value > 0) ? (
              <Donut data={stats.byCat} centreLabel={isCurrent ? 'THIS MONTH' : monthShort(month).toUpperCase()} />
            ) : (
              <Empty icon="🍩">No spending logged {isCurrent ? 'this month yet' : 'in this month'}.</Empty>
            )}
          </section>

          <RecentList onOpenSpending={onOpenSpending} />
        </div>
      </div>
    </div>
  );
}

function RecentList({ onOpenSpending }: { onOpenSpending: () => void }) {
  const { expenses, categoryById, categoryColor } = useData();
  const recent = expenses.slice(0, 5);
  return (
    <section className="card a-recent">
      <div className="card-head">
        <h3>Recent spending</h3>
        {recent.length > 0 && (
          <button type="button" className="link-btn" onClick={onOpenSpending}>
            See all
          </button>
        )}
      </div>
      {recent.length ? (
        <ul className="list">
          {recent.map((e) => {
            const c = e.category_id ? categoryById.get(e.category_id) : undefined;
            return (
              <li key={e.id} className="row">
                <span className="row-icon" style={{ ['--cat' as string]: categoryColor(e.category_id) }}>
                  {c?.emoji ?? '•'}
                </span>
                <span className="row-main">
                  <span className="row-title">{e.note || c?.name || 'Uncategorised'}</span>
                  <span className="row-sub">
                    {e.note ? `${c?.name ?? 'Uncategorised'} · ` : ''}
                    {friendlyDate(e.date)}
                  </span>
                </span>
                <span className="row-amount">−{money(e.amount)}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty icon="🧾">Your latest spending will show here.</Empty>
      )}
    </section>
  );
}
