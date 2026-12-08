import { useMeta } from '../../lib/meta';
import { CREDIT_STEPS, creditProgress, normaliseCreditChecklist, reportsDue, type CreditStepId } from '../../lib/creditHistory';
import { today, ukDate } from '../../lib/format';
import { t } from '../../lib/i18n';
import { errorText, useToast } from '../ui';

function stepText(id: CreditStepId): { title: string; detail: string; link?: string } {
  switch (id) {
    case 'electoral':
      return { title: t('Get on the electoral register'), detail: t('Lenders use it to confirm your address. Polish citizens living in the UK can register – it takes a few minutes online.'), link: 'https://www.gov.uk/register-to-vote' };
    case 'reports':
      return { title: t('Check all three credit reports'), detail: t('Experian, Equifax and TransUnion each keep a file on you, and you can see each one free. Lenders may use any of them.'), link: 'https://www.moneyhelper.org.uk/en/everyday-money/credit-and-purchases/how-to-improve-your-credit-score' };
    case 'bank':
      return { title: t('Use a UK current account'), detail: t('Have your pay go into a UK account and keep it in good order – no unarranged overdraft.') };
    case 'bills':
      return { title: t('Put a bill or two in your name'), detail: t('A phone contract or energy account in your name, paid by direct debit, adds a payment history to your file.') };
    case 'on_time':
      return { title: t('Pay everything on time'), detail: t('Late and missed payments stay on your file for 6 years. Direct debits for at least the minimum make this automatic.') };
    case 'builder':
      return { title: t('Consider a credit builder card'), detail: t('Use it for one small regular buy and clear it in full every month by direct debit, so you never pay interest.') };
    case 'utilisation':
      return { title: t('Keep card balances low'), detail: t('Using well under your credit limit – ideally less than a third – looks better to lenders than maxing out.') };
    case 'applications':
      return { title: t('Space out credit applications'), detail: t('Every full application leaves a hard search on your file. Use eligibility checkers first – they only do a soft search.') };
    case 'associations':
      return { title: t('Remove old financial links'), detail: t('A joint account or loan with an ex links your files. If you no longer share finances, ask the agencies for a notice of disassociation.') };
    case 'old_address':
      return { title: t('Close or update accounts at old addresses'), detail: t('Accounts still registered to an old address confuse lenders and can be a fraud risk.') };
    case 'mistakes':
      return { title: t('Fix mistakes and watch for fraud'), detail: t('Anything wrong or that you don’t recognise? Ask the credit agency to correct it – it’s free.') };
  }
}

export function CreditHistory() {
  const [c, setC] = useMeta('credit_history', normaliseCreditChecklist);
  const toast = useToast();
  const tday = today();
  const { done, total } = creditProgress(c);
  const toggle = (id: CreditStepId, on: boolean) => {
    const next = { ...c };
    if (on) next[id] = tday;
    else delete next[id];
    setC(next).catch((e) => toast({ text: errorText(e), error: true }));
  };

  return (
    <div className="stack">
      <section className="card" id="credit-progress">
        <h3>{t('{0} of {1} done', [done, total])}</h3>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className={`progress-fill${done === total ? ' done' : ''}`} style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <p className="muted small">{t('A UK credit file starts empty, even if you had a great history in Poland. These steps build it up over months, not days.')}</p>
        {reportsDue(c, tday) && <p className="warn-box small">{t('It’s been a year since you checked your credit reports – worth another look.')}</p>}
      </section>
      <section className="card">
        <ul className="list">
          {CREDIT_STEPS.map((id) => {
            const x = stepText(id);
            return (
              <li key={id} className="refund" data-step={id}>
                <label className="check-row">
                  <input type="checkbox" checked={!!c[id]} onChange={(e) => toggle(id, e.target.checked)} />
                  <span className="row-main">
                    <span className="row-title">{x.title}</span>
                    <span className="row-sub">{x.detail}</span>
                    {c[id] && <span className="row-sub ok-text">{t('Done {0}', [ukDate(c[id]!)])}</span>}
                  </span>
                </label>
                {x.link && (
                  <a className="small" href={x.link} target="_blank" rel="noopener noreferrer">
                    {t('Official guidance')}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <p className="muted small">{t('Kasa Finance doesn’t check your credit file or share anything with credit agencies.')}</p>
    </div>
  );
}
