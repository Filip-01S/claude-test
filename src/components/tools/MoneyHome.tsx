import { useEffect, useMemo, useState } from 'react';
import { useMeta } from '../../lib/meta';
import { normaliseTransfers, transferCost, transferSummary, type Transfer } from '../../lib/moneyHome';
import { gbpRates } from '../../lib/fx';
import { money, parseAmount, today, ukDate } from '../../lib/format';
import { t, tx } from '../../lib/i18n';
import { Empty, Icon, errorText, useToast } from '../ui';

const zl = (n: number) => `${n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

export function MoneyHome() {
  const [list, setList] = useMeta('transfers', normaliseTransfers);
  const toast = useToast();
  const tday = today();
  const [rateOn, setRateOn] = useState<((d: string) => number) | null>(null);
  const [rateErr, setRateErr] = useState(false);
  const [f, setF] = useState({ date: tday, gbp: '', pln: '', provider: '' });
  const oldest = useMemo(() => list.reduce((m, x) => (x.date < m ? x.date : m), tday), [list, tday]);

  useEffect(() => {
    if (!list.length) return;
    let live = true;
    gbpRates(oldest, tday, tday)
      .then((fn) => live && (setRateOn(() => fn), setRateErr(false)))
      .catch(() => live && setRateErr(true));
    return () => {
      live = false;
    };
  }, [oldest, tday, list.length]);

  const save = (next: Transfer[]) => setList(next).catch((e) => toast({ text: errorText(e), error: true }));
  const add = () => {
    const gbp = parseAmount(f.gbp);
    const pln = parseAmount(f.pln);
    if (!(gbp > 0) || !(pln > 0) || !f.date) return toast({ text: t('Enter the pounds you paid and the złoty that arrived.'), error: true });
    void save([{ id: `tr-${Date.now().toString(36)}`, date: f.date > tday ? tday : f.date, gbp, pln, provider: f.provider.trim().slice(0, 40) }, ...list].slice(0, 200)).then(() => {
      setF({ date: tday, gbp: '', pln: '', provider: f.provider });
    });
  };
  const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
  const summary = rateOn ? transferSummary(list, rateOn, tday) : null;

  return (
    <div className="stack">
      <section className="card">
        <h3>{t('Add a transfer')}</h3>
        <p className="muted small">{t('Enter what left your account in pounds (fees included) and the złoty that arrived. We compare it with the NBP mid rate for that day.')}</p>
        <div className="stack">
          <div className="row-2">
            <label className="field">
              <span>{t('You paid (£)')}</span>
              <input inputMode="decimal" placeholder="200" value={f.gbp} onChange={(e) => setF({ ...f, gbp: e.target.value })} />
            </label>
            <label className="field">
              <span>{t('Arrived (zł)')}</span>
              <input inputMode="decimal" placeholder="980" value={f.pln} onChange={(e) => setF({ ...f, pln: e.target.value })} />
            </label>
          </div>
          <div className="row-2">
            <label className="field">
              <span>{t('Date')}</span>
              <input type="date" max={tday} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </label>
            <label className="field">
              <span>{t('Sent with')}</span>
              <input placeholder={t('e.g. your bank')} value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} />
            </label>
          </div>
          <button type="button" className="btn primary wide" id="add-transfer" onClick={add}>
            <Icon name="plus" size={18} /> {t('Add transfer')}
          </button>
        </div>
      </section>

      {!list.length ? (
        <section className="card">
          <Empty icon="✈️">{t('No transfers yet. Add one to see how much the exchange rate and fees really cost.')}</Empty>
        </section>
      ) : (
        <>
          {rateErr && <p className="warn-box small">{t('Couldn’t get NBP rates right now. Try again later.')}</p>}
          {summary && summary.count > 0 && (
            <section className="card" id="transfer-summary">
              <h3>{t('Last 12 months')}</h3>
              <p className="refund-total">
                {tx('You sent {0} and lost about {1} ({2}%) to fees and the exchange rate.', [<strong>{money(summary.sent)}</strong>, <strong>{money(Math.max(0, summary.cost))}</strong>, Math.max(0, summary.pct)])}
              </p>
              {summary.providers.length > 1 && (
                <ul className="list">
                  {summary.providers.map((p, i) => (
                    <li key={p.provider} className="row">
                      <span className="rank">{i + 1}</span>
                      <span className="row-main">
                        <span className="row-title">{p.provider}</span>
                        <span className="row-sub">{t('{0}% average cost', [p.pct])}</span>
                      </span>
                      <span className="row-amount">{money(p.cost)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <section className="card">
            <h3>{t('Your transfers')}</h3>
            <ul className="list">
              {sorted.map((x) => {
                const c = rateOn ? transferCost(x, rateOn(x.date)) : null;
                return (
                  <li key={x.id} className="row" data-transfer={x.id}>
                    <span className="row-main">
                      <span className="row-title">{money(x.gbp)} → {zl(x.pln)}</span>
                      <span className="row-sub">
                        {ukDate(x.date)}
                        {x.provider ? ` · ${x.provider}` : ''}
                        {c ? ` · ${t('your rate {0}, NBP {1}', [c.yourRate, rateOn!(x.date)])}` : ''}
                      </span>
                    </span>
                    {c && <span className={`row-amount${c.cost > 0 ? ' neg' : ''}`}>{c.cost > 0 ? t('cost {0}', [money(c.cost)]) : t('no cost')}</span>}
                    <button type="button" className="icon-btn" aria-label={t('Delete')} onClick={() => void save(list.filter((y) => y.id !== x.id))}>
                      <Icon name="trash" size={18} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
      <p className="muted small">{t('The NBP mid rate is the fairest benchmark – no provider gives exactly that rate, but the closer you get, the less you lose.')}</p>
    </div>
  );
}
