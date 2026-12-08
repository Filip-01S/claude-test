import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useProfile } from '../lib/profile';
import { lang, t } from '../lib/i18n';
import { errorText, useToast } from './ui';

/** Opt-in switch for the monthly newsletter. Off unless the person turns it on. */
export function NewsletterCard() {
  const { profile, refresh } = useProfile();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!import.meta.env?.VITE_EMAILS || !profile) return null;
  const on = !!profile.newsletter;
  async function toggle() {
    setBusy(true);
    const { error } = await supabase.rpc('set_newsletter', { subscribe: !on, language: lang() });
    setBusy(false);
    if (error) return toast({ text: errorText(error), error: true });
    toast({ text: on ? t('You’re unsubscribed from the newsletter') : t('Subscribed – the next newsletter comes at the start of the month') });
    void refresh();
  }
  return (
    <section className="card">
      <div className="setting-row" id="newsletter">
        <div className="text">
          <strong>{t('Monthly newsletter')}</strong>
          <span className="muted small">{t('One email a month: UK money dates coming up, new features and tips for Poles in the UK. No adverts, and you can leave in one click.')}</span>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label={t('Monthly newsletter')} disabled={busy} className={`switch${on ? ' on' : ''}`} onClick={() => void toggle()} />
      </div>
    </section>
  );
}

export const unsubscribeToken = () => {
  const m = /^#unsubscribe=([0-9a-f-]{36})$/i.exec(location.hash);
  return m ? m[1] : null;
};

/** The page behind the link in every newsletter. Works signed out. */
export function Unsubscribe({ token, onDone }: { token: string; onDone: () => void }) {
  const [state, setState] = useState<'working' | 'done' | 'failed'>('working');
  useEffect(() => {
    supabase
      .rpc('newsletter_unsubscribe', { token })
      .then(({ error }) => setState(error ? 'failed' : 'done'), () => setState('failed'));
  }, [token]);
  return (
    <div className="login">
      <div className="login-card" id="unsubscribe">
        <h1>{t('Newsletter')}</h1>
        {state === 'working' && <p className="muted">{t('Unsubscribing…')}</p>}
        {state === 'done' && <p>{t('You’re unsubscribed and won’t get the newsletter again. You can turn it back on in Settings at any time.')}</p>}
        {state === 'failed' && <p className="error-text">{t('That didn’t work. Try the link again, or turn the newsletter off in Settings → Reminders & Siri.')}</p>}
        <button type="button" className="btn primary wide" onClick={onDone}>
          {t('Open Kasa Finance')}
        </button>
      </div>
    </div>
  );
}
