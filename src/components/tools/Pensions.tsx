import { useState } from 'react';
import { useMeta } from '../../lib/meta';
import { normalisePensions, potTotals, statePensionEstimate, STATE_PENSION, type PensionPot, type Pensions as P } from '../../lib/pensions';
import { money, parseAmount } from '../../lib/format';
import { t, tx } from '../../lib/i18n';
import { Empty, Icon, errorText, useToast } from '../ui';

export function Pensions() {
  const [p, setP] = useMeta('pensions', normalisePensions);
  const toast = useToast();
  const [f, setF] = useState({ name: '', value: '', monthly: '' });
  const save = (next: P) => setP(next).catch((e) => toast({ text: errorText(e), error: true }));
  const totals = potTotals(p);
  const sp = statePensionEstimate(p.niYears, p.polishYears);

  const add = () => {
    const value = parseAmount(f.value);
    const monthly = f.monthly.trim() ? parseAmount(f.monthly) : 0;
    if (!f.name.trim() || !(value >= 0) || !(monthly >= 0)) return toast({ text: t('Enter a name and the pot’s current value.'), error: true });
    const pot: PensionPot = { id: `pp-${Date.now().toString(36)}`, name: f.name.trim().slice(0, 60), value: value || 0, monthly: monthly || 0 };
    void save({ ...p, pots: [...p.pots, pot].slice(0, 30) }).then(() => setF({ name: '', value: '', monthly: '' }));
  };
  const years = (key: 'niYears' | 'polishYears', label: string) => (
    <label className="field">
      <span>{label}</span>
      <input inputMode="numeric" placeholder="0" defaultValue={p[key] || ''} onBlur={(e) => {
        const v = Math.floor(parseAmount(e.target.value));
        void save({ ...p, [key]: Number.isFinite(v) && v > 0 ? Math.min(v, 60) : 0 });
      }} />
    </label>
  );

  return (
    <div className="stack">
      <section className="card" id="pension-pots">
        <h3>{t('Your pension pots')}</h3>
        {!p.pots.length ? (
          <Empty icon="🏦">{t('Add each workplace or personal pension – old jobs too. Lost one? The Pension Tracing Service can find it.')}</Empty>
        ) : (
          <>
            <p className="refund-total">
              {tx('{0} in total, growing by {1} a year in contributions.', [<strong>{money(totals.value)}</strong>, <strong>{money(totals.yearly)}</strong>])}
            </p>
            <ul className="list">
              {p.pots.map((x) => (
                <li key={x.id} className="row" data-pot={x.id}>
                  <span className="row-main">
                    <span className="row-title">{x.name}</span>
                    {x.monthly > 0 && <span className="row-sub">{t('{0} a month paid in', [money(x.monthly)])}</span>}
                  </span>
                  <span className="row-amount">{money(x.value)}</span>
                  <button type="button" className="icon-btn" aria-label={t('Delete')} onClick={() => void save({ ...p, pots: p.pots.filter((y) => y.id !== x.id) })}>
                    <Icon name="trash" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="stack">
          <label className="field">
            <span>{t('Pension name')}</span>
            <input placeholder={t('e.g. Nest, or your employer’s scheme')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          <div className="row-2">
            <label className="field">
              <span>{t('Value now (£)')}</span>
              <input inputMode="decimal" placeholder="2500" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
            </label>
            <label className="field">
              <span>{t('Paid in a month (£)')}</span>
              <input inputMode="decimal" placeholder="150" value={f.monthly} onChange={(e) => setF({ ...f, monthly: e.target.value })} />
            </label>
          </div>
          <button type="button" className="btn soft wide" id="add-pot" onClick={add}>
            <Icon name="plus" size={18} /> {t('Add pension')}
          </button>
        </div>
        <a className="small" href="https://www.gov.uk/find-pension-contact-details" target="_blank" rel="noopener noreferrer">
          {t('Find a lost pension')}
        </a>
      </section>

      <section className="card" id="state-pension">
        <h3>{t('UK State Pension')}</h3>
        <div className="row-2">
          {years('niYears', t('Qualifying UK NI years'))}
          {years('polishYears', t('Years worked in Poland'))}
        </div>
        {p.niYears > 0 && (
          <p className="refund-total">
            {sp.qualifies
              ? tx('About {0} a week ({1} a year) in today’s money from your UK years so far.', [<strong>{money(sp.weekly)}</strong>, <strong>{money(sp.yearly)}</strong>])
              : t('You need at least {0} qualifying years to get any State Pension.', [STATE_PENSION.minYears])}
          </p>
        )}
        {sp.viaPoland && <p className="ok-text small">{t('Your years in Poland help you reach the 10-year minimum, but the UK only pays for your UK years.')}</p>}
        <p className="muted small">
          {t('The full new State Pension is {0} a week in {1}, for {2} qualifying years. Gaps can sometimes be filled with voluntary contributions.', [money(STATE_PENSION.fullWeekly), STATE_PENSION.taxYear, STATE_PENSION.fullYears])}
        </p>
        <a className="small" href="https://www.gov.uk/check-state-pension" target="_blank" rel="noopener noreferrer">
          {t('Check your real forecast on GOV.UK')}
        </a>
      </section>

      <section className="card">
        <h3>{t('Your Polish pension (ZUS)')}</h3>
        <p className="small">{t('Years you worked in Poland stay on your ZUS account. When you reach retirement age, Poland pays for those years and the UK pays for your UK years – you don’t lose either. Apply through the pension office of the country you live in.')}</p>
        <a className="small" href="https://www.zus.pl/" target="_blank" rel="noopener noreferrer">
          {t('Check your ZUS account (PUE ZUS)')}
        </a>
      </section>
      <p className="muted small">{t('A rough guide, not financial advice. For free, impartial help, contact Pension Wise or MoneyHelper.')}</p>
    </div>
  );
}
