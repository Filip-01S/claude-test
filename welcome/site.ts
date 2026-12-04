import '@fontsource-variable/manrope/wght.css';
import './site.css';

// The website shares its language with the app (localStorage "lang"), so switching here carries over.
type Lang = 'en' | 'pl';
const root = document.documentElement;
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'pl') return q;
  const saved = store.get('lang');
  if (saved === 'en' || saved === 'pl') return saved;
  return (navigator.languages ?? [navigator.language]).some((l) => l?.toLowerCase().startsWith('pl')) ? 'pl' : 'en';
}

const appBase = new URL('../', location.href);

function setLang(lang: Lang, save: boolean) {
  root.dataset.lang = lang;
  root.lang = lang === 'pl' ? 'pl' : 'en-GB';
  if (save) store.set('lang', lang);
  document.title = lang === 'pl' ? 'Kasa – wiesz, ile zostało do wypłaty' : 'Kasa – know what’s left until payday';
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-set-lang]')) b.setAttribute('aria-pressed', String(b.dataset.setLang === lang));
  // Links into the app carry the language so it opens in the same one.
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-app]')) {
    const u = new URL(appBase);
    u.search = `?app${a.hasAttribute('data-signup') ? '&signup' : ''}&lang=${lang}`;
    if (a.dataset.hash) u.hash = a.dataset.hash;
    a.href = u.href;
  }
  syncVideo();
}

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-set-lang]')) b.addEventListener('click', () => setLang(b.dataset.setLang as Lang, true));

// Promo video: muted autoplay of the visible language's cut; a button turns the sound on.
const soundBtn = document.querySelector<HTMLButtonElement>('.sound');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let soundOn = false;
function syncVideo() {
  for (const v of document.querySelectorAll<HTMLVideoElement>('.hero-video video')) {
    const active = v.lang === root.dataset.lang;
    if (!active) { v.pause(); continue; }
    v.muted = !soundOn;
    if (!reduceMotion || soundOn) void v.play().catch(() => {});
  }
}
soundBtn?.addEventListener('click', () => {
  soundOn = !soundOn;
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  for (const s of soundBtn.querySelectorAll('span')) s.textContent = soundOn ? (s.lang === 'pl' ? '🔊 Wycisz' : '🔊 Mute') : (s.lang === 'pl' ? '🔈 Włącz dźwięk' : '🔈 Sound on');
  const v = document.querySelector<HTMLVideoElement>(`.hero-video video[lang="${root.dataset.lang}"]`);
  if (v && soundOn) v.currentTime = 0;
  syncVideo();
});

setLang(initialLang(), false);
