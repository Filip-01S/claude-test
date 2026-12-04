import assert from 'node:assert/strict';
import { buildReminders, normaliseNotify } from '../../src/lib/push';

const now = new Date(2026, 11, 4, 12, 0); // 4 Dec 2026, midday local
const r = buildReminders({
  prefs: { ...normaliseNotify({ enabled: true }), hour: 9 },
  bills: [
    { id: 'rent', name: 'Rent', amount: 900, frequency: 'monthly', next_due: '2026-12-10' },
    { id: 'today', name: 'Already due', amount: 5, frequency: 'once', next_due: '2026-12-04' },
  ],
  paydays: { enabled: true, items: [{ id: 'p', day: 28, weekend: 'none', amount: 2000, sourceId: 's', auto: false, autoFrom: null }] },
  sourceName: () => 'Salary',
  invoices: [{ id: 'i', number: 'INV-001', client_name: 'Acme', due_date: '2026-12-20', status: 'sent', items: [{ description: 'x', qty: 1, unit: 500 }], vat_rate: 0 }],
  now,
  privateText: false,
});
const rent = r.find((x) => x.tag === 'bill:rent:2026-12-10');
assert.ok(rent, 'bill reminder scheduled');
assert.equal(new Date(rent!.send_at).getDate(), 9, 'the day before');
assert.equal(new Date(rent!.send_at).getHours(), 9, 'at the chosen hour');
assert.match(rent!.body, /Rent – £900\.00/);
assert.ok(!r.some((x) => x.tag.startsWith('bill:today')), 'nothing scheduled in the past');
assert.ok(r.some((x) => x.tag === 'pay:p:2026-12-28' && /£2,000\.00 from Salary/.test(x.body)), 'payday reminder');
assert.ok(r.some((x) => x.tag === 'inv:i:2026-12-20' && new Date(x.send_at).getDate() === 21), 'overdue invoice the day after due');
const priv = buildReminders({ prefs: normaliseNotify({ enabled: true }), bills: [{ id: 'rent', name: 'Rent', amount: 900, frequency: 'monthly', next_due: '2026-12-10' }], paydays: { enabled: false, items: [] }, sourceName: () => '', invoices: [], now, privateText: true });
assert.ok(priv.every((x) => !/Rent|900/.test(x.body)), 'with encryption on, no names or amounts leave the device');
// UK dates: a week before and the day before.
const uk = buildReminders({ prefs: normaliseNotify({ enabled: true }), bills: [], paydays: { enabled: false, items: [] }, sourceName: () => '', invoices: [], now, privateText: false, ukDates: [{ id: 'mot', date: '2026-12-20', title: 'MOT due' }] });
assert.deepEqual(uk.map((x) => x.tag).sort(), ['uk:mot:2026-12-20:1', 'uk:mot:2026-12-20:7']);
assert.equal(new Date(uk.find((x) => x.tag.endsWith(':7'))!.send_at).getDate(), 13);
assert.equal(buildReminders({ prefs: normaliseNotify({ enabled: true, dates: false }), bills: [], paydays: { enabled: false, items: [] }, sourceName: () => '', invoices: [], now, privateText: false, ukDates: [{ id: 'mot', date: '2026-12-20', title: 'MOT due' }] }).length, 0, 'can be switched off');
console.log('Reminder scheduling works.');
