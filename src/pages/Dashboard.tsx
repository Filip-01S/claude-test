import { useMemo, useState } from 'react';
import { Donut, IncomeSpendBars } from '../components/Charts';
import { Empty, MonthPicker } from '../components/ui';
import { useData } from '../lib/data';
import {
  currentMonth,
  daysUntil,
  friendlyDate,
  inMonth,
  lastDayOfMonth,
  money,
  monthShort,
  nextDueDate,
  shiftMonth,
} from '../lib/format';
import { BillRow } from './Bills';

export function Dashboard({ onOpenBills }: { onOpenBills: () => void }) {
  const { income, expenses, bills, categoryById, savings_goals } = useData();
  const [month, setMonth] = useState(currentMonth());

  const stats = useMemo(() => {
    const inc = income.filter((i) => inMonth(i.date, month)).reduce((s, i) => s + i.amount, 0);
    const out = expenses.filter((e) => inMonth(e.date, month)).reduce((s, e) => s + e.amount, 0);

    const byCat = new Map<string, number>();
    for (const e of expenses) {
      if (!inMonth(e.date, month)) continue;
      const name = (e.category_id && categoryById.get(e.category_id)?.name) || 'Uncategorised';
      byCat.set(name, (byCat.get(name) ?? 0) + e.amount);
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

    return { inc, out, left: inc - out, byCat: [...byCat].map(([label, value]) => ({ label, value })), bars, billsLeft };
  }, [income, expenses, bills, month, categoryById]);

  const upcoming = bills.filter((b) => daysUntil(b.next_due) <= 30).slice(0, 5);
  const saved = savings_goals.reduce((s, g) => s + g.saved_amount, 0);
  const isCurrent = month === currentMonth();

  return (
    <div className="page">
      <MonthPicker value={month} onChange={setMonth} />

      <section className="card hero">
        <div className="hero-main">
          <span className="label">Left this month</span>
          <span className={`big ${stats.left < 0 ? 'neg' : ''}`}>{money(stats.left)}</span>
          {stats.billsLeft > 0 && (
            <span className="muted small">
              {money(stats.left - stats.billsLeft)} after {money(stats.billsLeft)} of bills still due
            </span>
          )}
        </div>
        <div className="hero-split">
          <div>
            <span className="label">Income</span>
            <span className="income-text">{money(stats.inc)}</span>
          </div>
          <div>
            <span className="label">Spending</span>
            <span className="spend-text">{money(stats.out)}</span>
          </div>
          {saved > 0 && (
            <div>
              <span className="label">Saved</span>
              <span>{money(saved)}</span>
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Upcoming bills</h3>
          <button type="button" className="link-btn" onClick={onOpenBills}>
            All bills
          </button>
        </div>
        {upcoming.length ? (
          <ul className="list">
            {upcoming.map((b) => (
              <BillRow key={b.id} bill={b} compact />
            ))}
          </ul>
        ) : (
          <Empty>Nothing due in the next 30 days.</Empty>
        )}
      </section>

      <section className="card">
        <h3>Spending by category</h3>
        {stats.byCat.length ? (
          <Donut data={stats.byCat} centreLabel={isCurrent ? 'This month' : monthShort(month)} />
        ) : (
          <Empty>No spending logged {isCurrent ? 'this month yet' : 'in this month'}. Tap + to add some.</Empty>
        )}
      </section>

      <section className="card">
        <h3>Income vs spending</h3>
        <IncomeSpendBars data={stats.bars} />
      </section>

      <RecentList />
    </div>
  );
}

function RecentList() {
  const { expenses, categoryById } = useData();
  const recent = expenses.slice(0, 5);
  if (!recent.length) return null;
  return (
    <section className="card">
      <h3>Recent spending</h3>
      <ul className="list">
        {recent.map((e) => {
          const c = e.category_id ? categoryById.get(e.category_id) : undefined;
          return (
            <li key={e.id} className="row">
              <span className="row-icon">{c?.emoji ?? '•'}</span>
              <span className="row-main">
                <span>{c?.name ?? 'Uncategorised'}</span>
                <span className="muted small">
                  {friendlyDate(e.date)}
                  {e.note ? ` · ${e.note}` : ''}
                </span>
              </span>
              <span className="row-amount spend-text">−{money(e.amount)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
