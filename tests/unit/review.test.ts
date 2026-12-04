import assert from 'node:assert/strict';
import { monthReview, reviewDue } from '../../src/lib/review';

const ym = (d: { date: string }) => d.date.slice(0, 7);
const e = (date: string, category_id: string | null, amount: number) => ({ date, category_id, amount });
const expenses = [
  // three months of history
  ...['2026-08', '2026-09', '2026-10'].flatMap((m) => [e(`${m}-03`, 'food', 300), e(`${m}-05`, 'out', 100), e(`${m}-09`, 'fuel', 80)]),
  // November: food down, eating out up and over budget
  e('2026-11-02', 'food', 200), e('2026-11-06', 'out', 180), e('2026-11-12', 'fuel', 80), e('2026-11-20', null, 15),
];
const income = [{ date: '2026-11-28', amount: 1500 }, { date: '2026-10-28', amount: 1500 }];
const r = monthReview({ month: '2026-11', expenses, income, expenseMonth: ym, incomeMonth: ym, budgets: { out: 120 }, keepPct: 20 });

assert.equal(r.spending, 475);
assert.equal(r.income, 1500);
assert.equal(r.kept, 1025);
assert.equal(Math.round(r.keptPct!), 68);
assert.equal(r.prevSpending, 480);
assert.deepEqual(r.top.map((c) => c.id), ['food', 'out', 'fuel']);
assert.deepEqual(r.best, { id: 'food', spent: 200, usual: 300 });
assert.deepEqual(r.rise, { id: 'out', spent: 180, usual: 100 });
assert.equal(r.over.length, 1);
assert.equal(r.over[0].budget, 120);
// Over budget wins the tip: a weekly limit that fits the budget.
assert.deepEqual(r.tip, { kind: 'over', id: 'out', weekly: 27 });

// No budget broken: the rise is the tip.
const r2 = monthReview({ month: '2026-11', expenses, income, expenseMonth: ym, incomeMonth: ym, budgets: {}, keepPct: 20 });
assert.deepEqual(r2.tip, { kind: 'rise', id: 'out', extra: 80 });

// Nothing unusual: kept enough → put it in a goal; not enough → how far short.
const flat = ['2026-10', '2026-11'].map((m) => e(`${m}-03`, 'food', 300));
assert.equal(monthReview({ month: '2026-11', expenses: flat, income, expenseMonth: ym, incomeMonth: ym, budgets: {}, keepPct: 20 }).tip.kind, 'kept');
const tight = monthReview({ month: '2026-11', expenses: [...flat, e('2026-11-04', 'food', 1000)], income, expenseMonth: ym, incomeMonth: ym, budgets: {}, keepPct: 20 });
assert.equal(tight.tip.kind, 'rise');
const firstMonth = monthReview({ month: '2026-11', expenses: [e('2026-11-04', 'food', 1300)], income, expenseMonth: ym, incomeMonth: ym, budgets: {}, keepPct: 20 });
assert.equal(firstMonth.best, null, 'no history, no comparisons');
assert.deepEqual(firstMonth.tip, { kind: 'short', gap: 100 });

// When to offer it.
assert.equal(reviewDue('2026-12-03', '2026-12-01', '2026-11', null, true), true);
assert.equal(reviewDue('2026-12-11', '2026-12-01', '2026-11', null, true), false, 'only the first 10 days');
assert.equal(reviewDue('2026-12-03', '2026-12-01', '2026-11', '2026-11', true), false, 'dismissed');
assert.equal(reviewDue('2026-12-03', '2026-12-01', '2026-11', null, false), false, 'nothing to review');
assert.equal(reviewDue('2026-11-27', '2026-11-25', '2026-10', null, true), true, 'custom month start');

console.log('Month review works.');
