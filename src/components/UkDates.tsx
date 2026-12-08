import { useState } from 'react';
import { useMeta } from '../lib/meta';
import { allUkDates, anyUkDates, normaliseUkDates, upcomingUkDates, type UkDate, type UkDateId, type UkDatePrefs } from '../lib/ukDates';
import { today, ukDate } from '../lib/format';
import { t, tp } from '../lib/i18n';
import { Icon, Sheet, errorText, useToast } from './ui';
import { PremiumTeaser, usePremium } from '../lib/premium';

export function ukDateText(id: UkDateId): { title: string; detail: string; link: string } {
  switch (id) {
    case 'sa-return':
      return { title: t('Self Assessment: file and pay'), detail: t('Your online tax return and any tax owed (including a first payment on account) are due by 31 January.'), link: 'https://www.gov.uk/self-assessment-tax-returns/deadlines' };
    case 'sa-july':
      return { title: t('Second payment on account'), detail: t('If you make payments on account, the second one is due by 31 July.'), link: 'https://www.gov.uk/understand-self-assessment-bill/payments-on-account' };
    case 'sa-register':
      return { title: t('Register for Self Assessment'), detail: t('Started working for yourself, or had untaxed income in the last tax year? Register by 5 October.'), link: 'https://www.gov.uk/register-for-self-assessment' };
    case 'isa':
      return { title: t('Tax year ends – use your ISA allowance'), detail: t('Any ISA allowance you haven’t used by 5 April is lost – it doesn’t carry over.'), link: 'https://www.gov.uk/individual-savings-accounts' };
    case 'council-tax':
      return { title: t('New council tax year'), detail: t('New bills and instalments usually start in April. Check your band and discounts – living alone gets 25% off.'), link: 'https://www.gov.uk/council-tax' };
    case 'mot':
      return { title: t('MOT due'), detail: t('You can get an MOT up to a month (minus a day) early and keep the same renewal date.'), link: 'https://www.gov.uk/getting-an-mot' };
    case 'car-tax':
      return { title: t('Car tax due'), detail: t('Tax your vehicle online with the reference from your V5C or reminder letter.'), link: 'https://www.gov.uk/vehicle-tax' };
    case 'tv-licence':
      return { title: t('TV licence renewal'), detail: t('Renew it – or tell TV Licensing if you no longer need one and get a refund for any full months left.'), link: 'https://www.tvlicensing.co.uk/' };
    case 'passport':
      return { title: t('Passport expires'), detail: t('Renew early: many countries want 3–6 months left on your passport when you arrive.'), link: 'https://www.gov.uk/renew-adult-passport' };
    case 'licence':
      return { title: t('Driving licence photocard expires'), detail: t('The photocard has to be renewed every 10 years – you can do it online.'), link: 'https://www.gov.uk/renew-driving-licence' };
    case 'pl-id':
      return { title: t('Polish ID card expires'), detail: t('A new dowód osobisty can be applied for at a Polish consulate in the UK – you usually need to book an appointment well ahead, so start early.'), link: 'https://www.gov.pl/web/wielkabrytania' };
    case 'pl-passport':
      return { title: t('Polish passport expires'), detail: t('Polish passports are issued by the consulates and you need to apply in person. Appointments can be weeks away – book as soon as you can.'), link: 'https://www.gov.pl/web/wielkabrytania' };
    case 'ghic':
      return { title: t('GHIC expires'), detail: t('The Global Health Insurance Card is free from the NHS website. Other sites charge for the same application – don’t pay them.'), link: 'https://www.nhs.uk/using-the-nhs/healthcare-abroad/apply-for-a-free-uk-global-health-insurance-card-ghic/' };
    case 'euss':
      return { title: t('EU Settlement Scheme check'), detail: t('Check your status on GOV.UK and keep your UKVI account up to date when you get a new passport or ID card. With pre-settled status you can apply for settled status once you have 5 years’ continuous residence.'), link: 'https://www.gov.uk/view-prove-immigration-status' };
    case 'car-insurance':
      return { title: t('Car insurance renewal'), detail: t('Quotes are usually cheapest about 3–4 weeks before renewal. Compare, then ask your insurer to match – don’t let it auto-renew.'), link: 'https://www.moneyhelper.org.uk/en/everyday-money/insurance/car-insurance-explained' };
    case 'home-insurance':
      return { title: t('Home or contents insurance renewal'), detail: t('Check what you’re covered for and compare quotes a few weeks before renewal rather than letting it roll over.'), link: 'https://www.moneyhelper.org.uk/en/everyday-money/insurance/home-insurance-explained' };
  }
}

export const whenText = (days: number) =>
  days === 0 ? t('Today') : days === 1 ? t('Tomorrow') : days > 0 ? tp(days, 'in {n} day', 'in {n} days') : tp(-days, '{n} day ago', '{n} days ago');

export function UkDatesCard() {
  const [prefs, setPrefs] = useMeta('uk_dates', normaliseUkDates);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<UkDateId | null>(null);
  const tday = today();
  const soon = upcomingUkDates(prefs, tday);
  const next = allUkDates(prefs, tday)[0] as UkDate | undefined;
  const { locked, enabled } = usePremium();
  if (!enabled('uk_dates')) return null;
  if (locked('uk_dates')) return <PremiumTeaser feature="uk_dates" compact />;

  return (
    <section className="card uk-dates">
      <div className="card-head">
        <h3>{t('UK dates')}</h3>
        {anyUkDates(prefs) && (
          <button type="button" className="link-btn small" onClick={() => setEditing(true)}>
            {t('Edit')}
          </button>
        )}
      </div>
      {!anyUkDates(prefs) ? (
        <>
          <p className="muted small">{t('Never miss Self Assessment, your MOT, car tax, TV licence or passport renewal.')}</p>
          <button type="button" className="btn soft wide" onClick={() => setEditing(true)}>
            {t('Set up')}
          </button>
        </>
      ) : soon.length === 0 ? (
        <p className="muted small">{next ? t('Nothing due soon. Next: {0} on {1}.', [ukDateText(next.id).title, ukDate(next.date)]) : t('Nothing due soon.')}</p>
      ) : (
        <ul className="list">
          {soon.map((d) => {
            const x = ukDateText(d.id);
            return (
              <li key={d.id}>
                <button type="button" className="row tappable" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}>
                  <span className="row-main">
                    <span className="row-title">{x.title}</span>
                    <span className="row-sub">{ukDate(d.date)}</span>
                  </span>
                  <span className={`pill${d.days <= 7 ? ' soon' : ''}`}>{whenText(d.days)}</span>
                </button>
                {open === d.id && (
                  <p className="small uk-date-detail">
                    {x.detail}{' '}
                    <a href={x.link} target="_blank" rel="noopener noreferrer">
                      {t('Official guidance')}
                    </a>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editing && <UkDatesSheet prefs={prefs} onSave={setPrefs} onClose={() => setEditing(false)} />}
    </section>
  );
}

export function UkDatesSheet({ prefs, onSave, onClose }: { prefs: UkDatePrefs; onSave: (p: UkDatePrefs) => Promise<void>; onClose: () => void }) {
  const toast = useToast();
  const [p, setP] = useState(prefs);
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<UkDatePrefs>) => setP((cur) => ({ ...cur, ...x }));

  async function save() {
    setBusy(true);
    try {
      await onSave(p);
      toast({ text: t('Saved') });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), error: true });
      setBusy(false);
    }
  }

  const check = (key: 'selfAssessment' | 'isa' | 'councilTax', label: string) => (
    <label className="check-row">
      <input type="checkbox" checked={p[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );
  const date = (key: 'mot' | 'carTax' | 'tvLicence' | 'passport' | 'licence' | 'plId' | 'plPassport' | 'ghic' | 'carInsurance' | 'homeInsurance' | 'euss', label: string) => (
    <label className="field">
      <span>{label}</span>
      <input type="date" value={p[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <Sheet title={t('UK dates')} onClose={onClose}>
      <div className="stack">
        <h3 className="sheet-sub">{t('Deadlines that apply to you')}</h3>
        {check('selfAssessment', t('I do Self Assessment (self-employed, landlord or other untaxed income)'))}
        {check('isa', t('Remind me to use my ISA allowance before the tax year ends'))}
        {check('councilTax', t('Remind me when the new council tax year starts'))}
        <h3 className="sheet-sub">{t('Your renewal dates')}</h3>
        <p className="muted small">{t('Leave any you don’t need blank. MOT, car tax, TV licence and insurance dates repeat every year.')}</p>
        <div className="row-2">
          {date('mot', t('MOT due'))}
          {date('carTax', t('Car tax due'))}
        </div>
        <div className="row-2">
          {date('tvLicence', t('TV licence renewal'))}
          {date('passport', t('Passport expiry'))}
        </div>
        <div className="row-2">
          {date('licence', t('Driving licence photocard expiry'))}
          {date('ghic', t('GHIC expiry'))}
        </div>
        <div className="row-2">
          {date('carInsurance', t('Car insurance renewal'))}
          {date('homeInsurance', t('Home insurance renewal'))}
        </div>
        <h3 className="sheet-sub">{t('Polish documents and status')}</h3>
        <div className="row-2">
          {date('plId', t('Polish ID card expiry'))}
          {date('plPassport', t('Polish passport expiry'))}
        </div>
        {date('euss', t('EU Settlement Scheme: date to check your status'))}
        <button type="button" className="btn primary wide" disabled={busy} onClick={() => void save()}>
          <Icon name="check" size={18} /> {t('Save')}
        </button>
      </div>
    </Sheet>
  );
}
