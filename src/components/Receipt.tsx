import { useEffect, useRef, useState } from 'react';
import { useData } from '../lib/data';
import { LockBadge, usePremium } from '../lib/premium';
import { t } from '../lib/i18n';
import type { Expense } from '../lib/types';
import { receiptUrl, removeReceipts, uploadReceipt } from '../lib/receipts';
import { Icon, errorText, useToast } from './ui';

/**
 * Spending sheet: attach a photo of the receipt. For a new entry the photo is held
 * until the entry is saved (see `attachPending`); for an existing one it uploads straight away.
 */
export function ReceiptField({ entry: given, pending, onPending }: { entry?: Expense; pending: File | null; onPending: (f: File | null) => void }) {
  const { update, expenses } = useData();
  // The sheet holds the entry as it was when opened; follow the saved copy.
  const entry = given ? (expenses.find((e) => e.id === given.id) ?? given) : undefined;
  const { locked, enabled, openUpgrade } = usePremium();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [big, setBig] = useState(false);
  const path = entry?.receipt ?? null;

  // Show the saved photo, or a preview of the one waiting to be saved.
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    setUrl(null);
    if (pending) {
      made = URL.createObjectURL(pending);
      setUrl(made);
    } else if (path) {
      receiptUrl(path)
        .then((u) => {
          made = u;
          if (alive) setUrl(u);
          else URL.revokeObjectURL(u);
        })
        .catch(() => alive && setUrl(''));
    }
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [path, pending]);

  if (!enabled('receipts')) return null;

  async function chosen(file: File | undefined) {
    if (!file) return;
    if (!entry) return onPending(file);
    setBusy(true);
    try {
      const next = await uploadReceipt(entry.id, file);
      await update('expenses', entry.id, { receipt: next });
      if (path) await removeReceipts([path]).catch(() => {});
      toast({ text: t('Receipt saved') });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    } finally {
      setBusy(false);
    }
  }

  async function drop() {
    if (!entry) return onPending(null);
    if (!path || !confirm(t('Remove the receipt photo?'))) return;
    setBusy(true);
    try {
      await update('expenses', entry.id, { receipt: null });
      await removeReceipts([path]).catch(() => {});
      toast({ text: t('Receipt removed') });
    } catch (e) {
      toast({ text: errorText(e), error: true });
    } finally {
      setBusy(false);
    }
  }

  const has = !!(pending || path);
  return (
    <div className="receipt-field">
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={t('Receipt photo')}
        onChange={(e) => {
          void chosen(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {has ? (
        <>
          <button type="button" className="receipt-thumb" aria-label={t('Show the receipt')} onClick={() => url && setBig(true)}>
            {url ? <img src={url} alt="" /> : <span className="muted small">{url === '' ? t('Couldn’t load') : '…'}</span>}
          </button>
          <div className="receipt-actions">
            <span className="small">{pending ? t('Receipt added – saved with the entry') : t('Receipt')}</span>
            <div className="row-inline">
              <button type="button" className="btn small ghost" disabled={busy} onClick={() => input.current?.click()}>
                {t('Replace')}
              </button>
              <button type="button" className="btn small ghost" disabled={busy} onClick={() => void drop()}>
                {t('Remove')}
              </button>
            </div>
          </div>
        </>
      ) : (
        <button type="button" className="btn small soft receipt-add" disabled={busy} onClick={() => (locked('receipts') ? openUpgrade('receipts') : input.current?.click())}>
          <Icon name="camera" size={16} /> {busy ? t('Uploading…') : t('Add receipt photo')} <LockBadge feature="receipts" />
        </button>
      )}
      {big && url && (
        <div className="receipt-viewer" role="dialog" aria-modal="true" aria-label={t('Receipt')} onClick={() => setBig(false)}>
          <img src={url} alt={t('Receipt')} />
          <button type="button" className="icon-btn" aria-label={t('Close')} onClick={() => setBig(false)}>
            <Icon name="close" size={22} />
          </button>
        </div>
      )}
    </div>
  );
}

/** After saving a new entry: upload the photo chosen for it. */
export async function attachPending(file: File, entryId: string, update: (id: string, receipt: string) => Promise<unknown>) {
  const path = await uploadReceipt(entryId, file);
  await update(entryId, path);
}
