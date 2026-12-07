import { useState } from 'react';
import type { EntryTarget } from '../components/EntrySheet';
import { Transactions } from './Transactions';
import { HouseholdView } from './Household';
import { usePremium } from '../lib/premium';
import { t } from '../lib/i18n';

/** Spending tab: your own spending, or the household's shared list. */
export function SpendingPage({ onEdit }: { onEdit: (e: EntryTarget) => void }) {
  const { enabled } = usePremium();
  const [view, setView] = useState<'mine' | 'household'>(() => {
    try {
      return localStorage.getItem('spending-view') === 'household' ? 'household' : 'mine';
    } catch {
      return 'mine';
    }
  });
  const pick = (v: 'mine' | 'household') => {
    setView(v);
    try {
      localStorage.setItem('spending-view', v);
    } catch {
      /* private mode */
    }
  };
  const shown = enabled('household') ? view : 'mine';
  return (
    <>
      {enabled('household') && (
        <div className="page" style={{ paddingBottom: 0 }}>
          <div className="segmented spending-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={shown === 'mine'} className={shown === 'mine' ? 'on' : ''} onClick={() => pick('mine')}>
              {t('Mine')}
            </button>
            <button type="button" role="tab" aria-selected={shown === 'household'} className={shown === 'household' ? 'on' : ''} onClick={() => pick('household')}>
              {t('Household')}
            </button>
          </div>
        </div>
      )}
      {shown === 'mine' ? <Transactions kind="expense" onEdit={onEdit} /> : <div className="page"><HouseholdView /></div>}
    </>
  );
}
