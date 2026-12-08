import assert from 'node:assert/strict';
import { coverMonths, emergencyTarget, normaliseEmergency, suggestedMonthly } from '../../src/lib/emergencyFund';
import { depositCap, nextAnniversary, normaliseRent, overCap, protectBy } from '../../src/lib/rentDeposit';
import type { Bill, Expense } from '../../src/lib/types';

// Emergency fund
assert.deepEqual(normaliseEmergency({ months: 4, monthly: -1 }), { months: 3, monthly: 0, goalId: '' });
const bill = (amount: number, frequency: Bill['frequency']): Bill => ({ id: 'b' + amount, name: 'x', amount, frequency, next_due: '2026-12-20', category_id: null, note: null });
const exp = (date: string, amount: number): Expense => ({ id: date + amount, amount, category_id: null, date, note: null, created_at: '' });
const s = suggestedMonthly([bill(900, 'monthly'), bill(120, 'yearly'), bill(50, 'once')], [exp('2026-11-03', 300), exp('2026-11-20', 100), exp('2026-10-10', 200), exp('2026-12-01', 999), exp('2026-08-01', 999)], '2026-12');
assert.deepEqual(s, { bills: 910, spending: 300, total: 1210, monthsUsed: 2 }, 'last 3 full months, empty months skipped, this month ignored');
assert.equal(emergencyTarget(1210, 3), 3650, 'rounded up to £50');
assert.equal(coverMonths(1815, 1210), 1.5);
assert.equal(coverMonths(100, 0), 0);

// Rent and deposit
const eng = normaliseRent({ nation: 'england', rent: 1000, deposit: 1300, paidOn: '2026-11-02', start: '2026-11-15' });
assert.equal(protectBy(eng), '2026-12-02', 'England: 30 days');
assert.equal(depositCap(eng), 1153.85, '5 weeks of £12,000 a year');
assert.equal(overCap(eng), 146.15);
assert.equal(depositCap({ ...eng, rent: 5000 }), 6923.08, '6 weeks at £50,000 a year or more');
assert.equal(protectBy({ ...eng, nation: 'scotland' }), '2026-12-14', 'Scotland: 30 working days');
assert.equal(depositCap({ ...eng, nation: 'scotland' }), 2000, 'Scotland: 2 months');
assert.equal(protectBy({ ...eng, nation: 'ni' }), '2026-11-30', 'NI: 28 days');
assert.equal(depositCap({ ...eng, nation: 'ni' }), 1000);
assert.equal(depositCap({ ...eng, nation: 'wales' }), null);
assert.equal(overCap({ ...eng, deposit: 1000 }), 0);
assert.equal(normaliseRent({ nation: 'mars' }).nation, 'england');
assert.equal(nextAnniversary('2026-11-15', '2026-12-08'), '2027-11-15');
assert.equal(nextAnniversary('2024-12-20', '2026-12-08'), '2026-12-20');
assert.equal(nextAnniversary('2026-12-08', '2026-12-08'), '2027-12-08', 'the start day itself is not an anniversary');

console.log('Emergency fund and rent work.');
import { rentDates } from '../../src/lib/rentDeposit';
assert.deepEqual(rentDates(eng, '2026-11-20'), [{ id: 'deposit-protect', date: '2026-12-02' }, { id: 'tenancy-anniversary', date: '2027-11-15' }]);
assert.deepEqual(rentDates({ ...eng, protectedIn: 'DPS' }, '2026-11-20').map((x) => x.id), ['tenancy-anniversary'], 'no reminder once protected');
console.log('Rent reminders work.');
