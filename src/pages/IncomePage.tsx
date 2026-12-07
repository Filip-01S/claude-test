import { LockBadge } from '../lib/premium';
import { useState } from 'react';
import type { EntryTarget } from '../components/EntrySheet';
import { Transactions } from './Transactions';
import { Invoices } from './Invoices';
import { Ious } from './Ious';
import { t } from '../lib/i18n';

/** Income tab: your income entries, or invoices you've sent. */
export function IncomePage({ onEdit }: { onEdit: (e: EntryTarget) => void }) {
  const [view, setView] = useState<'entries' | 'invoices' | 'ious'>(() => {
    try {
      const v = sessionStorage.getItem('income-view');
      sessionStorage.removeItem('income-view');
      return v === 'invoices' || v === 'ious' ? v : 'entries';
    } catch {
      return 'entries';
    }
  });
  return (
    <>
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className="segmented income-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'entries'} className={view === 'entries' ? 'on' : ''} onClick={() => setView('entries')}>
            {t('Income')}
          </button>
          <button type="button" role="tab" aria-selected={view === 'invoices'} className={view === 'invoices' ? 'on' : ''} onClick={() => setView('invoices')}>
            {t('Invoices')}
            <LockBadge feature="invoices" />
          </button>
          <button type="button" role="tab" aria-selected={view === 'ious'} className={view === 'ious' ? 'on' : ''} onClick={() => setView('ious')}>
            {t('IOUs')}
          </button>
        </div>
      </div>
      {view === 'entries' ? <Transactions kind="income" onEdit={onEdit} /> : <div className="page">{view === 'invoices' ? <Invoices /> : <Ious />}</div>}
    </>
  );
}
