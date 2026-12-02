import { useEffect, useState } from 'react';
import { Icon } from '../components/ui';

/**
 * "Add Quid to your home screen" – the page behind the share link (…/#install).
 * Browsers don't let a website add itself to an iPhone home screen, so on iPhone this
 * shows the steps; on Android and desktop Chrome/Edge it offers a real Install button.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Chrome/Edge/Android fire this once, early – keep it for the Install button.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export const installLink = () => `${location.origin}${import.meta.env.BASE_URL}#install`;

type Platform = 'ios-safari' | 'ios-other' | 'android' | 'desktop';
function detect(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) {
    // In-app browsers (Instagram, Facebook, Gmail, LinkedIn…) can't add to the home screen.
    const inApp = /FBAN|FBAV|Instagram|LinkedInApp|GSA\/|Line\/|Snapchat|Twitter|musical_ly|TikTok/.test(ua);
    return inApp ? 'ios-other' : 'ios-safari';
  }
  return /Android/.test(ua) ? 'android' : 'desktop';
}

export function Install({ onDone }: { onDone: () => void }) {
  const [, force] = useState(0);
  const [copied, setCopied] = useState(false);
  const platform = detect();
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const installed = isStandalone();

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') deferred = null;
    force((n) => n + 1);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(installLink());
      setCopied(true);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="legal install">
      <div className="legal-inner install-inner">
        <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" width={72} height={72} className="login-logo" />
        <h1>Add Quid to your home screen</h1>
        <p className="muted">It opens full-screen like any other app – no App Store needed, and nothing to update.</p>

        {installed ? (
          <p className="ok-text">Quid is already on your home screen. 🎉</p>
        ) : deferred ? (
          <button type="button" className="btn primary wide" onClick={() => void install()}>
            <Icon name="download" size={18} /> Install Quid
          </button>
        ) : platform === 'ios-safari' ? (
          <ol className="install-steps">
            <li>
              <span className="step-n">1</span>
              <span>
                Tap the <strong>Share</strong> button <ShareGlyph /> – at the bottom of the screen (top right on iPad). If you
                can't see it, tap <strong>⋯</strong> first.
              </span>
            </li>
            <li>
              <span className="step-n">2</span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong> <span className="glyph">⊞</span>.
              </span>
            </li>
            <li>
              <span className="step-n">3</span>
              <span>
                Tap <strong>Add</strong>. Quid appears on your home screen – open it from there.
              </span>
            </li>
          </ol>
        ) : platform === 'ios-other' ? (
          <>
            <p>
              This app's browser can't add things to your home screen. Open this link in <strong>Safari</strong> instead:
            </p>
            <ol className="install-steps">
              <li>
                <span className="step-n">1</span>
                <span>
                  Tap <strong>⋯</strong> or the compass icon and choose <strong>Open in Safari</strong> – or copy the link below and paste it into Safari.
                </span>
              </li>
              <li>
                <span className="step-n">2</span>
                <span>
                  In Safari, tap <strong>Share</strong> <ShareGlyph /> → <strong>Add to Home Screen</strong> → <strong>Add</strong>.
                </span>
              </li>
            </ol>
            <button type="button" className="btn soft wide" onClick={() => void copy()}>
              {copied ? 'Link copied – paste it into Safari' : 'Copy link'}
            </button>
          </>
        ) : platform === 'android' ? (
          <ol className="install-steps">
            <li>
              <span className="step-n">1</span>
              <span>
                Open the browser menu <strong>⋮</strong> (top right in Chrome).
              </span>
            </li>
            <li>
              <span className="step-n">2</span>
              <span>
                Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm.
              </span>
            </li>
          </ol>
        ) : (
          <>
            <p>
              On a computer, look for the <strong>install</strong> icon at the right of the address bar in Chrome or Edge. Quid is
              made for your phone, though – open this link there:
            </p>
            <button type="button" className="btn soft wide" onClick={() => void copy()}>
              {copied ? 'Link copied' : 'Copy link'}
            </button>
          </>
        )}

        <button type="button" className="link-btn install-skip" onClick={onDone}>
          {installed ? 'Open Quid' : 'Continue in the browser'}
        </button>
      </div>
    </div>
  );
}

function ShareGlyph() {
  return (
    <svg className="glyph" width="16" height="18" viewBox="0 0 16 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-label="share icon">
      <path d="M8 13V2M4 5.5 8 1.5l4 4" />
      <path d="M5 8.5H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
    </svg>
  );
}

/** Settings: share the install link with someone (they still need an approved account). */
export function ShareQuid() {
  const [msg, setMsg] = useState<string | null>(null);
  async function share() {
    const url = installLink();
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Quid', text: 'Quid – budgeting that never sees your bank login. Add it to your home screen:', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMsg('Link copied');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setMsg(url);
    }
  }
  return (
    <section className="card">
      <h3>Share Quid</h3>
      <p className="muted small" style={{ marginTop: -4 }}>
        Send someone a link that shows them how to add Quid to their home screen. They'll still need to request an account.
      </p>
      <button type="button" className="btn soft wide" onClick={() => void share()}>
        <Icon name="download" size={18} /> Share install link
      </button>
      {msg && <p className="muted small" style={{ wordBreak: 'break-all' }}>{msg}</p>}
    </section>
  );
}
