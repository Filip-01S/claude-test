import { useState } from 'react';
import { usePremium } from '../lib/premium';
import { lang, t } from '../lib/i18n';
import { Icon } from './ui';

const KEY = 'announcement-dismissed';

/** The message the admin posted in Admin → Announcements. Each one can be dismissed once. */
export function AnnouncementBanner() {
  const { settings } = usePremium();
  const a = settings?.announcement;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  });
  if (!a?.text || hidden === String(a.id)) return null;
  const text = lang() === 'pl' && a.text_pl ? a.text_pl : a.text;
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, String(a.id));
    } catch {
      /* private mode */
    }
    setHidden(String(a.id));
  };
  return (
    <div className="page">
      <div className={`announcement ${a.tone}`} role="status">
        <Icon name={a.tone === 'warn' ? 'alert' : a.tone === 'new' ? 'star' : 'bulb'} size={18} />
        <span className="announcement-text">
          {text}
          {a.link && (
            <>
              {' '}
              <a href={a.link} target="_blank" rel="noreferrer">{t('More')}</a>
            </>
          )}
        </span>
        <button type="button" className="icon-btn" aria-label={t('Dismiss')} onClick={dismiss}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}
