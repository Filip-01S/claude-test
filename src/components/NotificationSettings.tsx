import { useState } from 'react';
import { disablePush, enablePush, normaliseNotify, pushSupport, type NotifyPrefs } from '../lib/push';
import { useMeta } from '../lib/meta';
import { usePremium, LockBadge } from '../lib/premium';
import { t } from '../lib/i18n';
import { errorText, useToast } from './ui';

/** Settings: phone notifications for bills, payday and overdue invoices. */
export function NotificationSettings() {
  const [prefs, setPrefs] = useMeta('notify_prefs', normaliseNotify);
  const { locked, enabled, openUpgrade } = usePremium();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const support = pushSupport();

  async function toggle() {
    if (locked('notifications')) return openUpgrade('notifications');
    setBusy(true);
    try {
      if (prefs.enabled) {
        await disablePush();
        await setPrefs({ ...prefs, enabled: false });
        toast({ text: t('Notifications off') });
      } else {
        await enablePush();
        await setPrefs({ ...prefs, enabled: true });
        toast({ text: t('Notifications on') });
      }
    } catch (e) {
      toast({ text: errorText(e), error: true });
    }
    setBusy(false);
  }
  const set = (p: Partial<NotifyPrefs>) => void setPrefs({ ...prefs, ...p }).catch((e) => toast({ text: errorText(e), error: true }));

  if (!enabled('notifications')) return null;
  return (
    <section className="card" id="notifications">
      <div className="setting-row">
        <div className="text">
          <strong>{t('Notifications')} <LockBadge feature="notifications" /></strong>
          <span className="muted small">
            {support === 'install-first'
              ? t('On iPhone, add Kasa to your Home Screen first (Share → Add to Home Screen), then turn this on from there.')
              : support === 'not-configured'
                ? t('Notifications aren’t set up for this app yet.')
                : support === 'unsupported'
                  ? t('This browser can’t show notifications.')
                  : t('Reminders on this device: bills the day before, payday, and invoices that go overdue.')}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.enabled}
          aria-label={t('Notifications')}
          disabled={busy || support !== 'ok'}
          className={`switch${prefs.enabled ? ' on' : ''}`}
          onClick={() => void toggle()}
        />
      </div>
      {prefs.enabled && support === 'ok' && (
        <div className="stack" style={{ marginTop: 6 }}>
          <label className="check-row">
            <input type="checkbox" checked={prefs.bills} onChange={(e) => set({ bills: e.target.checked })} />
            <span>{t('Bills – the day before they’re due')}</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={prefs.payday} onChange={(e) => set({ payday: e.target.checked })} />
            <span>{t('Payday')}</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={prefs.invoices} onChange={(e) => set({ invoices: e.target.checked })} />
            <span>{t('Invoices that go overdue')}</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={prefs.dates} onChange={(e) => set({ dates: e.target.checked })} />
            <span>{t('UK dates – a week before and the day before')}</span>
          </label>
          <label className="field">
            <span>{t('Time of day')}</span>
            <select value={prefs.hour} onChange={(e) => set({ hour: Number(e.target.value) })}>
              {Array.from({ length: 16 }, (_, i) => i + 6).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </section>
  );
}
