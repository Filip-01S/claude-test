import { useMemo, useState } from 'react';
import { Icon } from '../components/ui';
import { money, parseAmount } from '../lib/format';
import { PERIODS, RATES, estimatePayslip, payslipWarnings, type Frequency, type LoanPlan, type PayslipInput, type PensionType, type Warning } from '../lib/payslip';
import { t, tx } from '../lib/i18n';

const KEY = 'payslip-check';

type Saved = PayslipInput & { actualTax: string; actualTakeHome: string; grossText: string };

function load(): Saved {
  const fallback: Saved = { gross: 0, grossText: '', frequency: 'monthly', taxCode: '1257L', pensionPct: 5, pensionType: 'none', loans: [], postgrad: false, actualTax: '', actualTakeHome: '' };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return v && typeof v === 'object' ? { ...fallback, ...v } : fallback;
  } catch {
    return fallback;
  }
}

const FREQ: { id: Frequency; label: () => string }[] = [
  { id: 'weekly', label: () => t('Weekly') },
  { id: 'fortnightly', label: () => t('Every 2 weeks') },
  { id: 'four_weekly', label: () => t('Every 4 weeks') },
  { id: 'monthly', label: () => t('Monthly') },
];

const LOANS: { id: LoanPlan; label: () => string }[] = [
  { id: 'plan1', label: () => t('Plan 1') },
  { id: 'plan2', label: () => t('Plan 2') },
  { id: 'plan4', label: () => t('Plan 4 (Scotland)') },
  { id: 'plan5', label: () => t('Plan 5') },
];

function warningText(w: Warning, code: string): string {
  switch (w.id) {
    case 'invalid':
      return t("That doesn't look like a UK tax code. It's on your payslip, usually something like 1257L.");
    case 'emergency':
      return t("{0} is an emergency code: each payslip is worked out on its own, as if you'd just started. It's common after a new job. If it's still there after two or three payslips, give your employer your P45 or update your details in the HMRC app. Any tax you overpaid comes back through your pay once it's fixed.", [code]);
    case 'no_allowance':
      return t("You get no tax-free allowance on this job (0T). That's normal for a second job. If this is your only job, HMRC probably doesn't have your details yet – check your code in the HMRC app.");
    case 'flat_rate':
      return t("Every pound of this pay is taxed at the same rate ({0}). That's normal for a second job. If this is your main job, check your code with HMRC.", [code]);
    case 'k_code':
      return t('A K code means HMRC is collecting tax on something extra, like a company car, untaxed income or an earlier underpayment.');
    case 'no_tax':
      return t('NT means no tax is taken from this pay.');
    case 'marriage':
      return t('M or N at the end means Marriage Allowance: M if your partner gave you part of their allowance, N if you gave part of yours.');
    case 'odd_allowance':
      return t('Your tax-free allowance is {0}, not the usual {1}. HMRC may be collecting tax on a benefit or an underpayment, or adding something like work expenses. The HMRC app shows why.', [money(w.amount ?? 0), money(RATES.personalAllowance)]);
    case 'taper':
      return t("Over £100,000 a year, the tax-free allowance shrinks by £1 for every £2 earned. If your code hasn't caught up, you may owe tax after the year ends.");
    case 'overpaying':
      return t("You paid {0} more tax than we'd expect. Check your tax code – you may be due a refund.", [money(w.amount ?? 0)]);
    case 'underpaying':
      return t("You paid {0} less tax than we'd expect. That can be fine, but check your code so you don't owe tax after the year ends.", [money(w.amount ?? 0)]);
    case 'take_home_low':
      return t("Your take-home is {0} lower than we'd expect. It may be other deductions (a union, a salary advance, a benefit) – check each line on your payslip.", [money(w.amount ?? 0)]);
  }
}

export function Payslip() {
  const [s, setS] = useState<Saved>(load);
  const update = (p: Partial<Saved>) =>
    setS((cur) => {
      const next = { ...cur, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Not saved on this device, still works.
      }
      return next;
    });

  const gross = parseAmount(s.grossText);
  const input: PayslipInput = { ...s, gross: Number.isFinite(gross) ? gross : 0 };
  const r = useMemo(() => estimatePayslip(input), [JSON.stringify(input)]); // eslint-disable-line react-hooks/exhaustive-deps
  const actualTax = s.actualTax.trim() ? parseAmount(s.actualTax) : undefined;
  const actualTakeHome = s.actualTakeHome.trim() ? parseAmount(s.actualTakeHome) : undefined;
  const warnings = input.gross > 0 || !r.code.valid ? payslipWarnings(input, r, { tax: actualTax, takeHome: actualTakeHome }) : [];
  const yearly = (n: number) => money(n * PERIODS[s.frequency]);

  return (
    <div className="payslip">
      <section className="card">
        <h3>{t('Payslip checker')}</h3>
        <p className="muted small" style={{ marginTop: -4 }}>
          {t('Check your tax code and what you should take home. Everything stays on this device.')}
        </p>
        <div className="form">
          <div className="row-2">
            <label>
              {t('Paid')}
              <select value={s.frequency} onChange={(e) => update({ frequency: e.target.value as Frequency })}>
                {FREQ.map((f) => <option key={f.id} value={f.id}>{f.label()}</option>)}
              </select>
            </label>
            <label>
              {t('Gross pay')}
              <input inputMode="decimal" placeholder="£" aria-label={t('Gross pay per payslip')} value={s.grossText} onChange={(e) => update({ grossText: e.target.value })} />
            </label>
          </div>
          <label>
            {t('Tax code')}
            <input autoCapitalize="characters" spellCheck={false} placeholder="1257L" value={s.taxCode} onChange={(e) => update({ taxCode: e.target.value.toUpperCase().slice(0, 14) })} />
          </label>
          <div className="row-2">
            <label>
              {t('Pension')}
              <select value={s.pensionType} onChange={(e) => update({ pensionType: e.target.value as PensionType })}>
                <option value="none">{t('None')}</option>
                <option value="net_pay">{t('Taken before tax')}</option>
                <option value="sacrifice">{t('Salary sacrifice')}</option>
                <option value="relief_at_source">{t('Taken after tax')}</option>
              </select>
            </label>
            {s.pensionType !== 'none' && (
              <label>
                {t('Pension %')}
                <input inputMode="decimal" aria-label={t('Pension percentage')} value={String(s.pensionPct)} onChange={(e) => update({ pensionPct: Math.min(100, Math.max(0, Number(e.target.value.replace(',', '.')) || 0)) })} />
              </label>
            )}
          </div>
          <label>
            {t('Student loan')}
            <div className="check-list">
              {LOANS.map((l) => (
                <label key={l.id} className="check">
                  <input type="checkbox" checked={s.loans.includes(l.id)} onChange={(e) => update({ loans: e.target.checked ? [...s.loans, l.id] : s.loans.filter((x) => x !== l.id) })} />
                  {l.label()}
                </label>
              ))}
              <label className="check">
                <input type="checkbox" checked={s.postgrad} onChange={(e) => update({ postgrad: e.target.checked })} />
                {t('Postgraduate')}
              </label>
            </div>
          </label>
        </div>
      </section>

      {input.gross > 0 && r.code.valid && (
        <section className="card" id="payslip-result">
          <h3>{t('What your payslip should show')}</h3>
          <table className="payslip-table">
            <tbody>
              <tr><th>{t('Gross pay')}</th><td>{money(r.gross)}</td></tr>
              {r.pension > 0 && <tr><th>{t('Pension')}</th><td>−{money(r.pension)}</td></tr>}
              <tr><th>{t('Income Tax')}</th><td>−{money(r.tax)}</td></tr>
              <tr><th>{t('National Insurance')}</th><td>−{money(r.ni)}</td></tr>
              {r.studentLoan > 0 && <tr><th>{t('Student loan')}</th><td>−{money(r.studentLoan)}</td></tr>}
              {r.postgradLoan > 0 && <tr><th>{t('Postgraduate loan')}</th><td>−{money(r.postgradLoan)}</td></tr>}
              <tr className="total"><th>{t('Take-home')}</th><td>{money(r.takeHome)}</td></tr>
            </tbody>
          </table>
          <p className="muted small">{tx('About {0} a year take-home, from {1} gross.', [<strong>{yearly(r.takeHome)}</strong>, yearly(r.gross)])}</p>

          <h3 style={{ marginTop: 18 }}>{t('Compare with your payslip')}</h3>
          <div className="form"><div className="row-2">
            <label>
              {t('Tax paid')}
              <input inputMode="decimal" placeholder="£" aria-label={t('Tax on your payslip')} value={s.actualTax} onChange={(e) => update({ actualTax: e.target.value })} />
            </label>
            <label>
              {t('Take-home')}
              <input inputMode="decimal" placeholder="£" aria-label={t('Take-home on your payslip')} value={s.actualTakeHome} onChange={(e) => update({ actualTakeHome: e.target.value })} />
            </label>
          </div></div>
        </section>
      )}

      {warnings.length > 0 && (
        <section className="card" id="payslip-warnings">
          {warnings.map((w) => (
            <p key={w.id} className={w.level === 'warn' ? 'warn-box' : 'payslip-info'} data-warning={w.id}>
              {w.level === 'warn' && <Icon name="alert" size={18} />}
              <span>{warningText(w, r.code.raw)}</span>
            </p>
          ))}
        </section>
      )}
      {input.gross > 0 && r.code.valid && !warnings.some((w) => w.level === 'warn') && (
        <p className="ok-text small" id="payslip-ok">{t('Nothing looks wrong with this tax code.')}</p>
      )}

      <p className="muted small">
        {t('An estimate for the {0} tax year, worked out for one payslip at a time. It leaves out benefits in kind and other deductions, and payroll rounds slightly differently. It isn’t tax advice: check your code in the HMRC app or at gov.uk/check-income-tax-current-year.', [RATES.taxYear])}
      </p>
    </div>
  );
}
