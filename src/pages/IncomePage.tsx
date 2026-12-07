import { LockBadge, PremiumTeaser, usePremium } from '../lib/premium';
import { useState } from 'react';
import type { EntryTarget } from '../components/EntrySheet';
import { Transactions } from './Transactions';
import { Invoices } from './Invoices';
import { Ious } from './Ious';
import { Payslip } from './Payslip';
import { t } from '../lib/i18n';

export function IncomePage({ onEdit }: { onEdit: (e: EntryTarget) => void }) {
  const [view, setView] = useState<'entries' | 'invoices' | 'ious' | 'payslip'>(() => {
    try {
      const v = sessionStorage.getItem('income-view');
      sessionStorage.removeItem('income-view');
      return v === 'invoices' || v === 'ious' || v === 'payslip' ? v : 'entries';
    } catch {
      return 'entries';
    }
  });
  const { enabled, locked } = usePremium();
  const shown = view === 'invoices' && !enabled('invoices') ? 'entries' : view === 'ious' && !enabled('ious') ? 'entries' : view;
  return (
    <>
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className="segmented income-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={shown === 'entries'} className={shown === 'entries' ? 'on' : ''} onClick={() => setView('entries')}>
            {t('Income')}
          </button>
          {enabled('invoices') && (
            <button type="button" role="tab" aria-selected={shown === 'invoices'} className={shown === 'invoices' ? 'on' : ''} onClick={() => setView('invoices')}>
              {t('Invoices')}
              <LockBadge feature="invoices" />
            </button>
          )}
          {enabled('ious') && (
            <button type="button" role="tab" aria-selected={shown === 'ious'} className={shown === 'ious' ? 'on' : ''} onClick={() => setView('ious')}>
              {t('IOUs')}
              <LockBadge feature="ious" />
            </button>
          )}
          <button type="button" role="tab" aria-selected={shown === 'payslip'} className={shown === 'payslip' ? 'on' : ''} onClick={() => setView('payslip')}>
            {t('Payslip')}
          </button>
        </div>
      </div>
      {shown === 'entries' ? (
        <Transactions kind="income" onEdit={onEdit} />
      ) : (
        <div className="page">{shown === 'payslip' ? <Payslip /> : shown === 'invoices' ? <Invoices /> : locked('ious') ? <PremiumTeaser feature="ious" /> : <Ious />}</div>
      )}
    </>
  );
}
