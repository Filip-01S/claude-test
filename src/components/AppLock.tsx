import { useEffect, useState } from 'react';
import { isLocked, noteHidden, noteVisible, unlock } from '../lib/lock';
import { supabase } from '../lib/supabase';
import { errorText } from './ui';
import { t } from '../lib/i18n';
import { unlockName } from '../lib/unlockName';

/** Covers the app until Face ID / Touch ID / device PIN succeeds. */
export function AppLock({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(isLocked);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') noteHidden();
      else {
        if (isLocked()) setLocked(true);
        else noteVisible();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  async function tryUnlock() {
    setError(null);
    try {
      await unlock();
      setLocked(false);
    } catch (e) {
      const msg = errorText(e);
      setError(/abort|cancel|NotAllowed/i.test(msg) ? t("Not unlocked – try again.") : msg);
    }
  }

  if (!locked) return <>{children}</>;
  return (
    <div className="lock-screen">
      <div className="lock-card">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={64} height={64} className="login-logo" />
        <h1>{t("Kasa is locked")}</h1>
        <button type="button" className="btn primary wide" onClick={() => void tryUnlock()} autoFocus>
          {t('Unlock with {0}', [unlockName()])}
        </button>
        {error && <p className="error-text small">{error}</p>}
        <button type="button" className="link-btn" onClick={() => void supabase.auth.signOut()}>
          {t("Can't use {0}? Log out and sign in with your password", [unlockName()])}
        </button>
      </div>
    </div>
  );
}
