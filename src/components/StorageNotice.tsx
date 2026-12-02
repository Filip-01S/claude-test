import { useState } from 'react';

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
    <div className={`storage-notice${low ? ' low' : ''}`} role="region" aria-label="Storage notice">
      <p>
        🍪 <strong>No tracking cookies.</strong> This app only stores what's needed to keep you signed in and remember your
        settings on this device.{' '}
        <button type="button" className="link-btn" onClick={onPrivacy}>
          Privacy &amp; cookies
        </button>
      </p>
      <button type="button" className="btn primary small" onClick={ok}>
        OK
      </button>
    </div>
  );
}
