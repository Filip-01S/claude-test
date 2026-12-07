import assert from 'node:assert/strict';
import { SECRET_FIELDS, decryptRow, encryptRow, keyFromPassphrase, newConfig, open, openBytes, sealBytes, setE2EKey, e2eOn, E2ELockedError } from '../../src/lib/e2eHooks';

const pass = 'correct horse battery staple';
const { config, key } = await newConfig(pass);

// Off: rows pass straight through.
setE2EKey(null);
const row = { id: 'x', amount: 42.18, note: 'Tesco', date: '2026-12-01', category_id: 'c0' };
assert.deepEqual(await encryptRow('expenses', row), row);
assert.equal(e2eOn(), false);

// On: private fields sealed, placeholders fit the database rules, other columns untouched.
setE2EKey(key);
assert.equal(e2eOn(), true);
const sealed = await encryptRow('expenses', row);
assert.equal(sealed.amount, 0.01);
assert.equal(sealed.note, null);
assert.equal(sealed.date, '2026-12-01');
assert.equal(sealed.category_id, 'c0');
assert.match(String(sealed.enc), /^v1\./);
assert.ok(!String(sealed.enc).includes('Tesco'));
assert.deepEqual(await decryptRow('expenses', sealed), row);

// Each save uses a fresh IV.
assert.notEqual((await encryptRow('expenses', row)).enc, sealed.enc);

// A change that touches a private field re-seals everything, keeping the other private fields.
const patch = await encryptRow('expenses', { amount: 50 }, row);
assert.deepEqual(await decryptRow('expenses', { ...sealed, ...patch }), { ...row, amount: 50 });
// A change that doesn't touch private fields leaves the sealed data alone.
assert.deepEqual(await encryptRow('expenses', { date: '2026-12-02' }, row), { date: '2026-12-02' });

// Invoices: items survive the trip.
const inv = { id: 'i', number: 'INV-001', client_name: 'Żabka Ltd', client_email: 'a@b.c', client_address: null, items: [{ description: 'Work', qty: 2, unit: 100 }], vat_rate: 20, notes: null };
const sInv = await encryptRow('invoices', inv);
assert.equal(sInv.number, 'INV-001');
assert.deepEqual(sInv.items, []);
assert.deepEqual(await decryptRow('invoices', sInv), inv);

// Placeholders meet the table checks (amount > 0, names 1+ characters).
for (const [table, ph] of Object.entries(SECRET_FIELDS)) {
  for (const [k, v] of Object.entries(ph)) {
    if (k === 'amount' && table !== 'bills') assert.ok((v as number) > 0, `${table}.${k}`);
    if (k === 'target_amount') assert.ok((v as number) > 0);
    if (k === 'name' || k === 'client_name') assert.ok(String(v).length >= 1);
  }
}

// Passphrases: right one unlocks, wrong one doesn't.
assert.ok(await keyFromPassphrase(config, pass));
assert.equal(await keyFromPassphrase(config, 'wrong passphrase'), null);

// A different key can't read the data; no key means locked.
const other = await newConfig('another passphrase entirely');
await assert.rejects(open(String(sealed.enc), other.key));
setE2EKey(null, true);
await assert.rejects(decryptRow('expenses', sealed), E2ELockedError);
// Rows saved before encryption still read fine.
assert.deepEqual(await decryptRow('expenses', { ...row, enc: null }), row);

// Receipt photos: bytes in, scrambled bytes out, same bytes back; another key can't open them.
const photo = new Uint8Array([0xff, 0xd8, 1, 2, 3, 4, 5]);
const box = await sealBytes(photo, key);
assert.notDeepEqual(box.subarray(12, 19), photo);
assert.deepEqual(await openBytes(box, key), photo);
await assert.rejects(openBytes(box, other.key));
await assert.rejects(sealBytes(photo), E2ELockedError);

console.log('End-to-end encryption works.');
