import { useMeta } from '../../lib/meta';
import { depositCap, nextAnniversary, normaliseRent, overCap, protectBy, type Nation, type RentInfo } from '../../lib/rentDeposit';
import { money, parseAmount, today, ukDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { errorText, useToast } from '../ui';
import { whenText } from '../UkDates';

export const rentDateTitle = (id: 'deposit-protect' | 'tenancy-anniversary') => (id === 'deposit-protect' ? t('Deposit protection deadline') : t('Tenancy anniversary'));

const SCHEMES: Record<Nation, { name: string; url: string }[]> = {
  england: [
    { name: 'Deposit Protection Service', url: 'https://www.depositprotection.com/' },
    { name: 'mydeposits', url: 'https://www.mydeposits.co.uk/' },
    { name: 'Tenancy Deposit Scheme', url: 'https://www.tenancydepositscheme.com/' },
  ],
  wales: [
    { name: 'Deposit Protection Service', url: 'https://www.depositprotection.com/' },
    { name: 'mydeposits', url: 'https://www.mydeposits.co.uk/' },
    { name: 'Tenancy Deposit Scheme', url: 'https://www.tenancydepositscheme.com/' },
  ],
  scotland: [
    { name: 'SafeDeposits Scotland', url: 'https://www.safedepositsscotland.com/' },
    { name: 'mydeposits Scotland', url: 'https://www.mydepositsscotland.co.uk/' },
    { name: 'Letting Protection Service Scotland', url: 'https://www.lettingprotectionscotland.com/' },
  ],
  ni: [
    { name: 'TDS Northern Ireland', url: 'https://www.tdsnorthernireland.com/' },
    { name: 'mydeposits Northern Ireland', url: 'https://www.mydepositsni.co.uk/' },
  ],
};

export function RentDeposit() {
  const [r, setR] = useMeta('rent', normaliseRent);
  const toast = useToast();
  const tday = today();
  const save = (x: Partial<RentInfo>) => setR({ ...r, ...x }).catch((e) => toast({ text: errorText(e), error: true }));
  const by = protectBy(r);
  const byDays = by ? Math.round((Date.parse(by) - Date.parse(tday)) / 864e5) : 0;
  const cap = depositCap(r);
  const over = overCap(r);
  const ann = nextAnniversary(r.start, tday);
  const num = (key: 'rent' | 'deposit', label: string, placeholder: string) => (
    <label className="field">
      <span>{label}</span>
      <input inputMode="decimal" placeholder={placeholder} defaultValue={r[key] || ''} onBlur={(e) => {
        const v = parseAmount(e.target.value);
        void save({ [key]: Number.isFinite(v) && v > 0 ? v : 0 });
      }} />
    </label>
  );
  const date = (key: 'paidOn' | 'start', label: string) => (
    <label className="field">
      <span>{label}</span>
      <input type="date" value={r[key]} onChange={(e) => void save({ [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="stack">
      <section className="card">
        <h3>{t('Your tenancy')}</h3>
        <div className="stack">
          <label className="field">
            <span>{t('Where you rent')}</span>
            <select value={r.nation} onChange={(e) => void save({ nation: e.target.value as Nation })}>
              <option value="england">{t('England')}</option>
              <option value="wales">{t('Wales')}</option>
              <option value="scotland">{t('Scotland')}</option>
              <option value="ni">{t('Northern Ireland')}</option>
            </select>
          </label>
          <div className="row-2">
            {num('rent', t('Rent a month (£)'), '1000')}
            {num('deposit', t('Deposit (£)'), '1150')}
          </div>
          <div className="row-2">
            {date('paidOn', t('Deposit paid on'))}
            {date('start', t('Tenancy started'))}
          </div>
        </div>
      </section>

      {r.deposit > 0 && (
        <section className="card" id="deposit-check">
          <h3>{t('Is your deposit protected?')}</h3>
          <p className="small">
            {r.nation === 'scotland'
              ? t('Your landlord must put it in an approved scheme within 30 working days and tell you which one.')
              : r.nation === 'ni'
                ? t('Your landlord must put it in an approved scheme within 28 days and tell you which one.')
                : t('Your landlord must put it in an approved scheme within 30 days and tell you which one.')}
          </p>
          {by && !r.protectedIn && (
            <p className={byDays < 0 ? 'warn-box small' : 'small'}>
              {byDays < 0 ? t('The deadline was {0}. Check the schemes below – if it isn’t protected, get advice from Shelter or Citizens Advice.', [ukDate(by)]) : t('Deadline: {0} ({1}).', [ukDate(by), whenText(byDays)])}
            </p>
          )}
          <label className="field">
            <span>{t('Protected with')}</span>
            <select value={r.protectedIn} onChange={(e) => void save({ protectedIn: e.target.value })}>
              <option value="">{t('Not checked yet')}</option>
              {SCHEMES[r.nation].map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {r.protectedIn ? (
            <p className="ok-text small">{t('Protected – keep the scheme’s certificate and your inventory safe for when you move out.')}</p>
          ) : (
            <ul className="plain-links small">
              {SCHEMES[r.nation].map((s) => (
                <li key={s.name}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {t('Search {0}', [s.name])}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {cap !== null && r.rent > 0 && (
            <p className={over > 0 ? 'warn-box small' : 'muted small'} id="deposit-cap">
              {over > 0
                ? t('Your deposit is {0} over the legal maximum of {1}. You can ask your landlord to return the difference.', [money(over), money(cap)])
                : t('The legal maximum for your rent is {0}.', [money(cap)])}
            </p>
          )}
        </section>
      )}

      {ann && (
        <section className="card">
          <h3>{t('Tenancy anniversary')}</h3>
          <p className="small">{t('{0} ({1}). Rent can usually only go up once a year, with proper notice. If an increase looks above the local market rate, you can challenge it.', [ukDate(ann), whenText(Math.round((Date.parse(ann) - Date.parse(tday)) / 864e5))])}</p>
        </section>
      )}

      <p className="muted small">
        {t('General information, not legal advice. Shelter and Citizens Advice help renters for free.')}{' '}
        <a href="https://england.shelter.org.uk/housing_advice/tenancy_deposits" target="_blank" rel="noopener noreferrer">
          {t('Deposit rights')}
        </a>
      </p>
    </div>
  );
}
