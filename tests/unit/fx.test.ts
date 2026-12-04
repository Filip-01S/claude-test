import assert from 'node:assert/strict';
import { gbpRate, plnOf, plnToGbp, stripPln, withPln } from '../../src/lib/fx';

// Conversion and the note marker.
assert.equal(plnToGbp(250, 5.3342), 46.87);
assert.equal(plnToGbp(10, 0), 0);
const note = withPln('Prezent dla mamy #home', 250, 5.3342);
assert.equal(note, 'Prezent dla mamy #home [250.00 zł @ 5.3342]');
assert.deepEqual(plnOf(note), { pln: 250, rate: 5.3342 });
assert.equal(stripPln(note), 'Prezent dla mamy #home');
assert.equal(plnOf('Lunch'), null);
assert.equal(withPln(note, 300, 5.3), 'Prezent dla mamy #home [300.00 zł @ 5.3]', 'replaces, never stacks');
assert.equal(withPln('', 99.5, 5.1), '[99.50 zł @ 5.1]');

// Rate lookup: last table on or before the date (weekends have none), cached for past days.
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
};
const calls: string[] = [];
(globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
  calls.push(url);
  return { ok: true, json: async () => ({ rates: [{ effectiveDate: '2026-11-26', mid: 5.3533 }, { effectiveDate: '2026-11-27', mid: 5.3497 }] }) };
};
const sat = await gbpRate('2026-11-28', '2026-12-04');
assert.deepEqual(sat, { rate: 5.3497, date: '2026-11-27', source: 'nbp' });
assert.match(calls[0], /api\.nbp\.pl\/api\/exchangerates\/rates\/a\/gbp\/2026-11-18\/2026-11-28\//);
await gbpRate('2026-11-28', '2026-12-04');
assert.equal(calls.length, 1, 'cached');
// Future dates use today's rate.
await gbpRate('2027-01-10', '2026-12-04');
assert.match(calls[1], /\/2026-12-04\//);
console.log('Złoty conversion works.');
