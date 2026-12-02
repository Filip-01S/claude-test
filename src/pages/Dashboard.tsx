import { useMemo, useState } from 'react';
import { Donut, IncomeSpendBars } from '../components/Charts';
import { Empty, Icon } from '../components/ui';
import { useData } from '../lib/data';
import {
  currentMonth,
  daysUntil,
  friendlyDate,
  inMonth,
  lastDayOfMonth,
  money,
  monthLabel,
  monthShort,
  nextDueDate,
  shiftMonth,
} from '../lib/format';
import { BillRow } from './Bills';

export function Dashboard({ onOpenBills, onOpenSpending }: { onOpenBills: () => void; onOpenSpending: () => void }) {
  const { income, expenses, bills, categoryById, categoryColor, savings_goals } = useData();
  const [month, setMonth] = useState(currentMonth());
  const isCurrent = month === currentMonth();

  const stats = useMemo(() => {
    const inc = income.filter((i) => inMonth(i.date, month)).reduce((s, i) => s + i.amount, 0);
    const out = expenses.filter((e) => inMonth(e.date, month)).reduce((s, e) => s + e.amount, 0);

    const byCat = new Map<string, { label: string; value: number; color: string }>();
    for (const e of expenses) {
      if (!inMonth(e.date, month)) continue;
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
    const bars = months.map((m) => ({
      label: monthShort(m),
      income: income.filter((i) => inMonth(i.date, m)).reduce((s, i) => s + i.amount, 0),
      spending: expenses.filter((e) => inMonth(e.date, m)).reduce((s, e) => s + e.amount, 0),
    }));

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

    return { inc, out, left: inc - out, byCat: [...byCat.values()], bars, billsLeft };
  }, [income, expenses, bills, month, categoryById, categoryColor]);

  const upcoming = bills.filter((b) => daysUntil(b.next_due) <= 30).slice(0, 5);
  const saved = savings_goals.reduce((s, g) => s + g.saved_amount, 0);
  const spentPct = stats.inc > 0 ? (stats.out / stats.inc) * 100 : stats.out > 0 ? 100 : 0;

  return (
    <div className="page">
      <div className="dash">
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
          <span className="hero-sub">
            {stats.billsLeft > 0
              ? `${money(stats.left - stats.billsLeft)} after ${money(stats.billsLeft)} of bills still due`
              : stats.inc === 0 && stats.out === 0
                ? 'Nothing logged yet – tap + to add your first entry'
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

        <div className="stats a-stats">
          <div className="stat">
            <div className="stat-icon in"><Icon name="in" size={17} /></div>
            <span className="label">Income</span>
            <span className="stat-value income-text">{money(stats.inc)}</span>
          </div>
          <div className="stat">
            <div className="stat-icon out"><Icon name="out" size={17} /></div>
            <span className="label">Spending</span>
            <span className="stat-value spend-text">{money(stats.out)}</span>
          </div>
          <div className="stat">
            <div className="stat-icon save"><Icon name="goals" size={17} /></div>
            <span className="label">Saved</span>
            <span className="stat-value">{money(saved)}</span>
          </div>
        </div>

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

        <section className="card a-cats">
          <h3>Spending by category</h3>
          {stats.byCat.length ? (
            <Donut data={stats.byCat} centreLabel={isCurrent ? 'THIS MONTH' : monthShort(month).toUpperCase()} />
          ) : (
            <Empty icon="🍩">No spending logged {isCurrent ? 'this month yet' : 'in this month'}.</Empty>
          )}
        </section>

        <section className="card a-trend">
          <h3>Income vs spending</h3>
          <IncomeSpendBars data={stats.bars} />
        </section>

        <RecentList onOpenSpending={onOpenSpending} />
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
