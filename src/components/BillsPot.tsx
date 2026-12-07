import { useState } from 'react';
import { useData } from '../lib/data';
import { normaliseBillsPot, potStatus, type BillsPot } from '../lib/billsPot';
import { money, parseAmount, today, ukDate } from '../lib/format';
import { useMeta } from '../lib/meta';
import { t, tp } from '../lib/i18n';
import { Icon, errorText, useToast } from './ui';
import { PremiumTeaser, usePremium } from '../lib/premium';

export const useBillsPot = () => useMeta('bills_pot', normaliseBillsPot);

/** Yearly-bills pot: put a little aside each month so once-a-year bills are never a shock. */
export function BillsPotCard() {
  const { bills } = useData();
  const [pot, setPot] = useBillsPot();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const st = potStatus(bills, pot, today());
  const { locked, enabled } = usePremium();
  if ((!st.items.length && !pot.enabled) || !enabled('bills_pot')) return null;
  if (locked('bills_pot')) return <PremiumTeaser feature="bills_pot" compact />;

  const save = (next: BillsPot, msg: string) =>
    setPot(next).then(
      () => toast({ text: msg }),
      (e) => toast({ text: errorText(e), error: true }),
    );

  if (!pot.enabled)
    return (
      <section className="card pot">
        <h3>{t('Yearly bills pot')}</h3>
        <p className="muted small" style={{ marginTop: -4 }}>
          {t('Spread once-a-year and quarterly bills over the year: put {0} a month aside and the money is there when they’re due.', [money(st.monthly)])}
        </p>
        <button type="button" className="btn soft wide" onClick={() => void save({ ...pot, enabled: true }, t('Yearly bills pot started'))}>
          {t('Start a yearly bills pot')}
        </button>
      </section>
    );

  function add(e: React.FormEvent) {
    e.preventDefault();
    const v = parseAmount(amount);
    if (!(v > 0)) return toast({ text: t('Enter an amount in £'), error: true });
    setAmount('');
    void save({ ...pot, moves: [...pot.moves, { id: `m-${Date.now().toString(36)}`, date: today(), amount: v }] }, t('Added {0} to the pot', [money(v)]));
  }

  const status = st.diff >= -0.5 ? 'ok' : 'warn';
  return (
    <section className="card pot">
      <div className="card-head">
        <h3>{t('Yearly bills pot')}</h3>
        <span className={`pill ${status}`}>{st.diff >= -0.5 ? t('On track') : t('{0} behind', [money(-st.diff)])}</span>
      </div>
      <div className="pot-figures">
        <div>
          <span className="label">{t('In the pot')}</span>
          <span className="pot-big">{money(st.balance)}</span>
        </div>
        <div>
          <span className="label">{t('Put aside monthly')}</span>
          <span className="pot-big">{money(st.monthly)}</span>
        </div>
      </div>
      <p className="muted small" style={{ margin: '6px 0 10px' }}>
        {t('By now there should be {0} in it for the bills below.', [money(st.shouldHave)])}
      </p>
      <ul className="list">
        {st.items.map((x) => (
          <li key={x.bill.id} className="row">
            <span className="row-main">
              <span className="row-title">{x.bill.name}</span>
              <span className="row-sub">
                {money(x.bill.amount)} · {ukDate(x.bill.next_due)} · {tp(x.daysLeft, 'in {n} day', 'in {n} days')}
              </span>
            </span>
            <span className="row-amount">{t('{0}/mo', [money(x.perMonth)])}</span>
          </li>
        ))}
      </ul>
      <form className="add-row" onSubmit={add} style={{ marginTop: 10 }}>
        <input inputMode="decimal" placeholder={st.monthly.toFixed(2)} aria-label={t('Amount added to the pot')} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button className="btn primary" disabled={!amount.trim()}>
          {t('Add')}
        </button>
      </form>
      <p className="muted small" style={{ margin: '8px 0 0' }}>{t('When you tick one of these bills as paid, its amount comes out of the pot automatically.')}</p>
      {pot.moves.length > 0 && (
        <details className="howto" style={{ marginTop: 8 }}>
          <summary>{t('History')}</summary>
          <ul className="list">
            {[...pot.moves].reverse().slice(0, 30).map((m) => (
              <li key={m.id} className="row">
                <span className="row-main">
                  <span className="row-title">{m.amount >= 0 ? `+${money(m.amount)}` : `−${money(-m.amount)}`}</span>
                  <span className="row-sub">
                    {ukDate(m.date)}
                    {m.note ? ` · ${m.note}` : ''}
                  </span>
                </span>
                <button type="button" className="icon-btn danger-text" aria-label={t('Remove')} onClick={() => void save({ ...pot, moves: pot.moves.filter((x) => x.id !== m.id) }, t('Removed'))}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="link-btn small" onClick={() => void save({ ...pot, enabled: false }, t('Yearly bills pot turned off'))}>
            {t('Turn off the pot')}
          </button>
        </details>
      )}
    </section>
  );
}
