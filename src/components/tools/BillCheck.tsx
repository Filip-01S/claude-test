import { useData } from '../../lib/data';
import { useMeta } from '../../lib/meta';
import { billTips, BILL_LINKS, normaliseBillAnswers, type BillAnswers, type BillTip } from '../../lib/billCheck';
import { money } from '../../lib/format';
import { t, tx } from '../../lib/i18n';
import { Empty, errorText, useToast } from '../ui';

function tipText(x: BillTip): { title: string; detail: string } {
  switch (x.id) {
    case 'council_single':
      return { title: t('Single person discount'), detail: t('If no other adult (18+) lives with you, your council gives 25% off council tax. Apply on your council’s website.') };
    case 'council_band':
      return { title: t('Check your council tax band'), detail: t('Compare your band with similar homes on your street. If yours looks too high, you can ask the Valuation Office Agency to check it – but bands can go up as well as down.') };
    case 'broadband':
      return { title: t('Broadband out of contract?'), detail: t('Prices usually jump when the minimum term ends. Ask your provider for a new deal or switch – your provider has to tell you when your contract ends.') };
    case 'mobile':
      return { title: t('Mobile phone'), detail: t('If you’ve paid off your phone, you may still be paying for it. A SIM-only deal is often much cheaper.') };
    case 'energy':
      return { title: t('Energy direct debit'), detail: t('Send meter readings every month so you pay for what you use, and check your direct debit isn’t much higher than your usage. A big credit can be refunded on request.') };
    case 'insurance':
      return { title: t('Insurance renewal'), detail: t('Don’t let it auto-renew. Compare quotes a few weeks before the renewal date and ask your insurer to match.') };
    case 'tv_licence':
      return { title: t('You may not need a TV licence'), detail: t('You only need one to watch or record live TV on any channel, or to use BBC iPlayer. Streaming services like Netflix alone don’t need one – you can cancel and claim a refund for full unused months.') };
    case 'water':
      return { title: t('Water bill'), detail: t('If you live alone or in a small household, a water meter can cut the bill. Ask your water company – many offer help for low incomes too.') };
    case 'social_tariff':
      return { title: t('Social tariffs'), detail: t('On Universal Credit or other benefits? Many broadband, mobile and water companies offer cheaper “social tariffs”.') };
  }
}

export function BillCheck() {
  const { bills } = useData();
  const [a, setA] = useMeta('bill_check', normaliseBillAnswers);
  const toast = useToast();
  const update = (p: Partial<BillAnswers>) => setA({ ...a, ...p }).catch((e) => toast({ text: errorText(e), error: true }));
  const tips = billTips(bills, a);
  const total = tips.reduce((s, x) => s + (x.saving ?? 0), 0);

  return (
    <div className="stack">
      <section className="card">
        <h3>{t('About your home')}</h3>
        <div className="stack">
          <label className="check-row">
            <input type="checkbox" checked={a.livesAlone} onChange={(e) => update({ livesAlone: e.target.checked })} />
            <span>{t('I’m the only adult living at my address')}</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={a.noLiveTv} onChange={(e) => update({ noLiveTv: e.target.checked })} />
            <span>{t('I never watch live TV or BBC iPlayer')}</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={a.onBenefits} onChange={(e) => update({ onBenefits: e.target.checked })} />
            <span>{t('I get Universal Credit or another benefit')}</span>
          </label>
        </div>
      </section>

      {!bills.length ? (
        <section className="card">
          <Empty icon="🧾">{t('Add your bills on the Bills tab and they’ll be checked here.')}</Empty>
        </section>
      ) : !tips.length ? (
        <section className="card">
          <p className="ok-text small">{t('Nothing to flag in your bills right now.')}</p>
        </section>
      ) : (
        <section className="card" id="bill-tips">
          <h3>{t('Worth a look')}</h3>
          {total > 0 && <p className="refund-total">{tx('Up to {0} a year to save.', [<strong>{money(total)}</strong>])}</p>}
          <ul className="list">
            {tips.map((x) => {
              const txt = tipText(x);
              const link = BILL_LINKS[x.id];
              return (
                <li key={x.id} className="refund" data-tip={x.id}>
                  <div className="row">
                    <span className="row-main">
                      <span className="row-title">{txt.title}</span>
                      {x.bill && <span className="row-sub strong-sub">{x.bill}</span>}
                      <span className="row-sub">{txt.detail}</span>
                    </span>
                    {x.saving ? <span className="row-amount">{t('{0}/yr', [money(x.saving)])}</span> : null}
                  </div>
                  {link && (
                    <a className="small" href={link} target="_blank" rel="noopener noreferrer">
                      {t('Official guidance')}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p className="muted small">{t('Bills are matched by name, so name them clearly (for example “Council tax” or “Octopus Energy”).')}</p>
    </div>
  );
}
