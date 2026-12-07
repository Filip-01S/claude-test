import assert from 'node:assert/strict';
import { estimatePayslip, parseTaxCode, payslipWarnings, type PayslipInput } from '../../src/lib/payslip';

const base: PayslipInput = { gross: 2500, frequency: 'monthly', taxCode: '1257L', pensionPct: 0, pensionType: 'none', loans: [], postgrad: false };
const near = (a: number, b: number, msg: string) => assert.ok(Math.abs(a - b) < 0.02, `${msg}: ${a} vs ${b}`);

// Tax codes
assert.equal(parseTaxCode('1257L').allowance, 12570);
assert.equal(parseTaxCode('s1257l').region, 'scotland');
assert.equal(parseTaxCode('C1257L').region, 'wales');
assert.ok(parseTaxCode('1257L M1').emergency, 'M1 is emergency');
assert.ok(parseTaxCode('1257LW1').emergency, 'W1 is emergency');
assert.ok(parseTaxCode('1257L X').emergency, 'X is emergency');
assert.equal(parseTaxCode('K475').allowance, -4750);
assert.equal(parseTaxCode('BR').flatRate, 0.2);
assert.equal(parseTaxCode('D0').flatRate, 0.4);
assert.equal(parseTaxCode('SD0').flatRate, 0.21);
assert.ok(parseTaxCode('NT').noTax);
assert.equal(parseTaxCode('0T').allowance, 0);
assert.ok(!parseTaxCode('hello').valid);
assert.ok(!parseTaxCode('').valid);

// £30,000 a year, monthly, England
const a = estimatePayslip(base);
near(a.tax, 290.5, 'monthly tax');
near(a.ni, 116.2, 'monthly NI');
near(a.takeHome, 2093.3, 'monthly take-home');

// Scotland
near(estimatePayslip({ ...base, taxCode: 'S1257L' }).tax, 287.59, 'Scottish tax');

// Student loan plan 2: 9% over £2,448.75 a month, rounded down
assert.equal(estimatePayslip({ ...base, loans: ['plan2'] }).studentLoan, 4);
// With two plans, the lower threshold is collected
assert.equal(estimatePayslip({ ...base, loans: ['plan2', 'plan1'] }).studentLoan, Math.floor((2500 - 26900 / 12) * 0.09));

// BR and K codes
near(estimatePayslip({ ...base, taxCode: 'BR' }).tax, 500, 'BR tax');
near(estimatePayslip({ ...base, taxCode: 'K475' }).tax, 579.17, 'K code tax');

// Weekly
const w = estimatePayslip({ ...base, gross: 600, frequency: 'weekly' });
near(w.tax, 71.65, 'weekly tax');
near(w.ni, 28.66, 'weekly NI');

// Pensions: salary sacrifice lowers NI too, net pay doesn't
const sac = estimatePayslip({ ...base, pensionPct: 5, pensionType: 'sacrifice' });
const net = estimatePayslip({ ...base, pensionPct: 5, pensionType: 'net_pay' });
assert.ok(sac.ni < a.ni && net.ni === a.ni, 'sacrifice lowers NI, net pay does not');
near(sac.tax, net.tax, 'both lower tax the same');
near(estimatePayslip({ ...base, pensionPct: 5, pensionType: 'relief_at_source' }).pension, 100, 'relief at source takes 80%');

// Warnings
const ids = (i: PayslipInput, actual?: { tax?: number; takeHome?: number }) => payslipWarnings(i, estimatePayslip(i), actual).map((x) => x.id);
assert.deepEqual(ids({ ...base, taxCode: '1257L M1' }), ['emergency']);
assert.deepEqual(ids({ ...base, taxCode: '0T' }), ['no_allowance']);
assert.deepEqual(ids({ ...base, taxCode: 'BR' }), ['flat_rate']);
assert.deepEqual(ids({ ...base, taxCode: 'nonsense' }), ['invalid']);
assert.deepEqual(ids({ ...base, taxCode: '1100L' }), ['odd_allowance']);
assert.deepEqual(ids({ ...base, taxCode: '1383M' }), ['marriage']);
assert.deepEqual(ids({ ...base, gross: 9000 }), ['taper']);
assert.deepEqual(ids(base, { tax: 400 }), ['overpaying']);
assert.deepEqual(ids(base, { tax: 290.5, takeHome: 2093 }), []);
assert.deepEqual(ids(base, { takeHome: 1900 }), ['take_home_low']);

console.log('Payslip checks work.');
