import { useState } from 'react';
import { t, tx } from '../lib/i18n';

const KEY = 'storage-notice-ok';

function seen() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** A one-time, non-blocking notice. Not a consent prompt: the app only uses strictly necessary storage. */
export function StorageNotice({ onPrivacy, low = false }: { onPrivacy: () => void; low?: boolean }) {
  const [hidden, setHidden] = useState(seen);
  if (hidden) return null;
  const ok = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* private mode – just hide for now */
    }
    setHidden(true);
  };
  return (
    <div className={`storage-notice${low ? ' low' : ''}`} role="region" aria-label={t("Storage notice")}>
      <p>
        {tx("No cookies or tracking here – just your sign-in and settings, kept on this device. {0}", [<button type="button" className="link-btn" onClick={onPrivacy}>
          {t("Privacy & cookies")}
        </button>])}
      </p>
      <button type="button" className="btn primary small" onClick={ok}>
        {t("OK")}
      </button>
    </div>
  );
}
