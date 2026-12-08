import { useMeta } from '../../lib/meta';
import { findRefunds, normaliseRefundAnswers, refundTotals, REFUND_LINKS, RELIEF, type RefundAnswers, type RefundId } from '../../lib/taxRefunds';
import { money, parseAmount } from '../../lib/format';
import { t, tx } from '../../lib/i18n';
import { errorText, useToast } from '../ui';

function refundText(id: RefundId, a: RefundAnswers): { title: string; how: string } {
  switch (id) {
    case 'uniform':
      return { title: t('Uniform, work clothing and tools'), how: t('If you wash or repair a uniform yourself, or buy tools for work, you can claim a flat rate – usually {0} a year, more in some jobs. Claim online with your Government Gateway account.', [money(RELIEF.uniformFlatRate)]) };
    case 'mileage':
      return { title: t('Mileage in your own car'), how: t('For work journeys (not your normal commute) HMRC allows 45p a mile for the first 10,000 miles. If your employer pays less, you can claim tax relief on the difference. Agency workers travelling to different sites often qualify.') };
    case 'wfh':
      return { title: t('Working from home'), how: t('Only if your employer requires you to work from home – not if you choose to. The flat rate is £6 a week.') };
    case 'fees':
      return { title: t('Professional fees and subscriptions'), how: t('Fees for a body on HMRC’s approved list (for example a nursing or engineering body) that you need for your job.') };
    case 'marriage':
      return { title: t('Marriage Allowance'), how: t('The partner earning under £12,570 can give £1,260 of their tax-free allowance to the other, who must pay basic-rate tax. It can be backdated up to 4 years.') };
    case 'pension':
      return { title: t('Extra pension tax relief'), how: t('With a “relief at source” pension, the provider only adds basic-rate relief. As a higher-rate payer you claim the other {0} through Self Assessment or by contacting HMRC.', [money(((a.pensionAmount || 0) / 0.8) * 0.2)]) };
    case 'emergency':
      return { title: t('Emergency tax after leaving a job'), how: t('If you stopped working and paid too much tax, claim it back online or with form P50. If you’re still working, it usually comes back through your pay once your tax code is fixed.') };
    case 'leaving':
      return { title: t('Leaving the UK'), how: t('Moving abroad mid-year often means you paid too much tax. Tell HMRC with form P85 to claim it back.') };
  }
}

export function TaxRefunds() {
  const [a, setA] = useMeta('tax_refunds', normaliseRefundAnswers);
  const toast = useToast();
  const update = (p: Partial<RefundAnswers>) => setA({ ...a, ...p }).catch((e) => toast({ text: errorText(e), error: true }));
  const found = findRefunds(a);
  const totals = refundTotals(found);

  const q = (key: 'uniform' | 'mileage' | 'wfh' | 'fees' | 'marriage' | 'pension' | 'emergency' | 'leaving', label: string) => (
    <label className="check-row" data-q={key}>
      <input type="checkbox" checked={a[key]} onChange={(e) => update({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );
  const amount = (key: 'miles' | 'paidPence' | 'feesAmount' | 'pensionAmount', label: string, placeholder: string) => (
    <label className="field">
      <span>{label}</span>
      <input inputMode="decimal" placeholder={placeholder} defaultValue={a[key] || ''} onBlur={(e) => {
        const v = parseAmount(e.target.value);
        update({ [key]: Number.isFinite(v) && v > 0 ? v : 0 });
      }} />
    </label>
  );

  return (
    <div className="stack">
      <section className="card">
        <h3>{t('Answer a few questions')}</h3>
        <div className="stack">
          <label className="field">
            <span>{t('Your tax rate')}</span>
            <select value={a.rate} onChange={(e) => update({ rate: e.target.value === '40' ? 40 : 20 })}>
              <option value="20">{t('Basic rate (20%) – most people')}</option>
              <option value="40">{t('Higher rate (40%)')}</option>
            </select>
          </label>
          {q('uniform', t('I wear a uniform or protective clothing I wash myself, or buy my own work tools'))}
          {q('mileage', t('I drive my own car for work (not just to and from my usual workplace)'))}
          {a.mileage && (
            <div className="row-2">
              {amount('miles', t('Work miles a year'), '4000')}
              {amount('paidPence', t('Employer pays (pence a mile)'), '25')}
            </div>
          )}
          {q('wfh', t('My employer requires me to work from home'))}
          {q('fees', t('I pay a professional fee or membership I need for my job'))}
          {a.fees && amount('feesAmount', t('Yearly fee'), '£')}
          {q('marriage', t('I’m married or in a civil partnership, and one of us earns under £12,570'))}
          {q('pension', t('I pay into a personal or “relief at source” pension'))}
          {a.pension && a.rate === 40 && amount('pensionAmount', t('What you pay in a year'), '£')}
          {q('emergency', t('I paid emergency tax and then stopped working'))}
          {q('leaving', t('I’m leaving the UK, or left during this tax year'))}
        </div>
      </section>

      {found.length > 0 && (
        <section className="card" id="refunds-found">
          <h3>{t('What you could claim')}</h3>
          {totals.thisYear > 0 && (
            <p className="refund-total">
              {tx('About {0} a year – up to {1} including the last 4 tax years.', [<strong>{money(totals.thisYear)}</strong>, <strong>{money(totals.withPast)}</strong>])}
            </p>
          )}
          <ul className="list">
            {found.map((r) => {
              const x = refundText(r.id, a);
              return (
                <li key={r.id} className="refund" data-refund={r.id}>
                  <div className="row">
                    <span className="row-main">
                      <span className="row-title">{x.title}</span>
                      <span className="row-sub">{x.how}</span>
                    </span>
                    {r.perYear !== null && <span className="row-amount">{t('{0}/yr', [money(r.perYear)])}</span>}
                  </div>
                  <a className="small" href={REFUND_LINKS[r.id]} target="_blank" rel="noopener noreferrer">
                    {t('How to claim on GOV.UK')}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="warn-box small">
        {t('Claim directly with HMRC – it’s free. Refund companies keep a share of your refund, and HMRC never asks for bank details by text or email.')}
      </p>
      <p className="muted small">{t('Estimates for the {0} tax year, before any limits that apply to you. Not tax advice.', ['2026/27'])}</p>
    </div>
  );
}
