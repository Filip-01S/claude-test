import { useMemo, useState } from 'react';
import { useData } from '../lib/data';
import { sameMerchant } from '../lib/bankImport';
import { money, today } from '../lib/format';
import { useMeta } from '../lib/meta';
import { findPriceRises, normaliseSeen, type PriceRise } from '../lib/priceRises';
import { t } from '../lib/i18n';
import { Icon, errorText, useToast } from './ui';
import { usePremium } from '../lib/premium';

export function usePriceRises() {
  const { expenses } = useData();
  const [seen, setSeen] = useMeta('price_rises_seen', normaliseSeen);
  const all = useMemo(() => findPriceRises(expenses, today()), [expenses]);
  const fresh = all.filter((r) => !seen.includes(r.id));
  const dismiss = (r: PriceRise) => setSeen([...seen, r.id]);
  return { fresh, dismiss };
}

/** "Netflix went up from £10.99 to £12.99" – with a one-tap bill update when there's a matching bill. */
export function PriceRiseAlerts() {
  const { fresh, dismiss } = usePriceRises();
  const { bills, update } = useData();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const { locked, enabled } = usePremium();
  if (!fresh.length || locked('price_rises') || !enabled('price_rises')) return null;

  async function updateBill(r: PriceRise, billId: string) {
    setBusy(r.id);
    try {
      await update('bills', billId, { amount: r.to });
      await dismiss(r);
      toast({ text: t('Bill updated to {0}', [money(r.to)]) });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(null);
  }

  return (
    <>
      {fresh.slice(0, 3).map((r) => {
        const bill = bills.find((b) => sameMerchant(b.name, r.name) && Math.abs(b.amount - r.from) < 0.015);
        return (
          <div key={r.id} className="card slim-row price-rise">
            <span className="slim-icon warn" aria-hidden="true"><Icon name="chart" size={17} /></span>
            <span className="row-main">
              <span className="row-title">{t('{0} went up', [r.name])}</span>
              <span className="row-sub">
                {t('{0} → {1} · {2} more a year', [money(r.from), money(r.to), money(r.yearlyExtra)])}
              </span>
            </span>
            {bill && (
              <button type="button" className="btn soft small" disabled={busy === r.id} onClick={() => void updateBill(r, bill.id)}>
                {t('Update bill')}
              </button>
            )}
            <button type="button" className="icon-btn slim-close" aria-label={t('Dismiss')} onClick={() => void dismiss(r)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        );
      })}
    </>
  );
}
