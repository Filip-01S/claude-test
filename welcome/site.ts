import '@fontsource-variable/manrope/wght.css';
import './site.css';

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
  document.title = lang === 'pl' ? 'Kasa Finance – wiesz, ile zostało do wypłaty' : 'Kasa Finance – know what’s left until payday';
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-set-lang]')) b.setAttribute('aria-pressed', String(b.dataset.setLang === lang));
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-app]')) {
    const u = new URL(appBase);
    u.search = `?app${a.hasAttribute('data-signup') ? '&signup' : ''}&lang=${lang}`;
    if (a.dataset.hash) u.hash = a.dataset.hash;
    a.href = u.href;
  }
  syncVideo();
}

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-set-lang]')) b.addEventListener('click', () => setLang(b.dataset.setLang as Lang, true));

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

type Tier = 'plus' | 'pro';
interface PublicPlan { name?: string; monthly?: number | null; yearly?: number | null; enabled?: boolean }
interface Pricing { paywall: boolean; open_signups: boolean; trial_days: number; plans: { plus: PublicPlan; pro: PublicPlan }; features: Record<string, Tier> }

const FEATURES: [string, string, string][] = [
  ['import', 'Bank statement import', 'Import wyciągów bankowych'],
  ['forecast', 'Cash-flow forecast', 'Prognoza przepływów'],
  ['uk_dates', 'UK money dates', 'Ważne terminy w Wielkiej Brytanii'],
  ['notifications', 'Notifications', 'Powiadomienia'],
  ['auto_entries', 'Automatic entries', 'Automatyczne wpisy'],
  ['bills_pot', 'Yearly bills pot', 'Skarbonka na roczne rachunki'],
  ['price_rises', 'Price-rise alerts', 'Alerty o podwyżkach'],
  ['month_review', 'Month-end review', 'Podsumowanie miesiąca'],
  ['year_review', 'Year in review', 'Podsumowanie roku'],
  ['month_report', 'Monthly PDF report', 'Miesięczny raport PDF'],
  ['receipts', 'Receipt photos', 'Zdjęcia paragonów'],
  ['challenges', 'Savings challenges', 'Wyzwania oszczędnościowe'],
  ['debt', 'Debt payoff planner', 'Plan spłaty długów'],
  ['invoices', 'Invoices', 'Faktury'],
  ['ious', 'IOUs', 'Rozliczenia'],
  ['household', 'Shared household', 'Wspólne gospodarstwo'],
  ['net_worth', 'Net worth', 'Majątek netto'],
  ['tax', 'Company tax pot', 'Rezerwa na podatek firmy'],
  ['tax_pack', 'Accountant pack', 'Pakiet dla księgowego'],
  ['themes', 'Colour themes', 'Motywy kolorystyczne'],
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
const both = (tag: 'span' | 'p', en: string, pl: string, cls = '') =>
  [el(tag, { lang: 'en', ...(cls ? { class: cls } : {}) }, en), el(tag, { lang: 'pl', ...(cls ? { class: cls } : {}) }, pl)];
const gbp = (n: number, l: Lang) => {
  const v = n.toFixed(n % 1 ? 2 : 0);
  return '£' + (l === 'pl' ? v.replace('.', ',') : v);
};
const amount = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);

function planCard(p: PublicPlan, ids: string[], intro: [string, string] | null, featured: boolean) {
  const card = el('div', { class: featured ? 'plan plan-premium' : 'plan' });
  card.append(el('h3', {}, String(p.name ?? '').slice(0, 40)));
  const m = amount(p.monthly), y = amount(p.yearly);
  const price = el('p', { class: 'price' });
  if (m) price.append(...both('span', '', ''));
  const spans = price.querySelectorAll('span');
  if (m && spans.length === 2) {
    spans[0].append(gbp(m, 'en'), el('small', {}, ' a month'));
    spans[1].append(gbp(m, 'pl'), el('small', {}, ' miesięcznie'));
  } else if (y) {
    price.append(el('span', { lang: 'en' }, gbp(y, 'en'), el('small', {}, ' a year')), el('span', { lang: 'pl' }, gbp(y, 'pl'), el('small', {}, ' rocznie')));
  }
  card.append(price);
  if (m && y) card.append(...both('p', `or ${gbp(y, 'en')} a year`, `lub ${gbp(y, 'pl')} rocznie`, 'muted'));
  if (intro) card.append(...both('p', intro[0], intro[1], 'muted'));
  const ul = el('ul', { class: 'ticks' });
  for (const [id, en, pl] of FEATURES) if (ids.includes(id)) ul.append(el('li', {}, ...both('span', en, pl)));
  card.append(ul);
  return card;
}

function applyPricing(d: Pricing) {
  root.dataset.signups = d.open_signups ? 'open' : 'closed';
  const fallback = document.querySelector('[data-paid-fallback]');
  if (!fallback) return;
  if (!d.paywall) {
    fallback.remove();
    for (const n of document.querySelectorAll<HTMLElement>('[data-free-all]')) n.hidden = false;
    for (const n of document.querySelectorAll<HTMLElement>('[data-paid-note]')) n.hidden = true;
    return;
  }
  const of = (tier: Tier) => Object.entries(d.features ?? {}).filter(([, v]) => v === tier).map(([k]) => k);
  const plus = of('plus'), pro = of('pro');
  const cards: HTMLElement[] = [];
  const plusName = String(d.plans?.plus?.name ?? 'Plus');
  if (plus.length) cards.push(planCard(d.plans.plus, plus, ['Everything in Free, plus:', 'Wszystko z planu bezpłatnego oraz:'], !pro.length));
  if (pro.length && d.plans?.pro?.enabled !== false)
    cards.push(planCard(d.plans.pro, pro, plus.length ? [`Everything in ${plusName}, plus:`, `Wszystko z planu ${plusName} oraz:`] : ['Everything in Free, plus:', 'Wszystko z planu bezpłatnego oraz:'], true));
  if (!cards.length) return;
  const trial = Math.max(0, Math.min(60, Number(d.trial_days) || 0));
  if (trial) cards[cards.length - 1].append(...both('p', `Your first subscription starts with a ${trial}-day free trial.`, `Pierwsza subskrypcja zaczyna się od ${trial}-dniowego bezpłatnego okresu próbnego.`, 'small muted'));
  fallback.replaceWith(...cards);
  document.querySelector('.plans')?.classList.toggle('three', cards.length > 1);
}

async function loadPricing() {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!url || !key) return;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/public_pricing`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) {
      const open = await fetch(`${url}/rest/v1/rpc/signups_open`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: '{}' });
      if (open.ok) root.dataset.signups = (await open.json()) === false ? 'closed' : 'open';
      return;
    }
    const d = (await res.json()) as Pricing | null;
    if (d && typeof d === 'object') applyPricing(d);
  } catch {
    return;
  }
}
void loadPricing();
