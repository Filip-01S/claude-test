import assert from 'node:assert/strict';
import { simulate } from '../../src/lib/debt';

const debts = [
  { id: 'card', name: 'Credit card', balance: 2000, apr: 24.9, minPayment: 50 },
  { id: 'loan', name: 'Car loan', balance: 5000, apr: 6.9, minPayment: 150 },
  { id: 'store', name: 'Store card', balance: 400, apr: 29.9, minPayment: 25 },
];
const snow = simulate(debts, 400, 'snowball');
const ava = simulate(debts, 400, 'avalanche');
assert.ok(snow.months && ava.months, 'both finish');
assert.equal(snow.order[0].id, 'store', 'snowball clears the smallest first');
assert.equal(ava.order[0].id, 'store', 'avalanche clears the highest rate first');
assert.equal(ava.order[1].id, 'card', 'then the next highest rate');
assert.ok(ava.totalInterest <= snow.totalInterest, 'avalanche never costs more interest');
// Paying less than the interest never finishes
assert.equal(simulate([{ id: 'x', name: 'x', balance: 10000, apr: 30, minPayment: 100 }], 100, 'avalanche').months, null);
// Hand-checked: £1,200 at 0% with £100/month takes 12 months
assert.equal(simulate([{ id: 'x', name: 'x', balance: 1200, apr: 0, minPayment: 100 }], 100, 'snowball').months, 12);
console.log(`Debt planner works (snowball ${snow.months} months / £${snow.totalInterest}, avalanche ${ava.months} months / £${ava.totalInterest}).`);
