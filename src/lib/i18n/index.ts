/**
 * Tiny translation layer. English text is the key; other languages map English → translation.
 *   t('Saved')                         → "Zapisano"
 *   t('Logged {0}', [money(x)])        → "Zapisano {0}" with the value filled in
 *   tx('I agree to the {0}', [<a/>])   → same, but placeholders can be React elements
 *   tp(n, '{n} entry', '{n} entries')  → correct plural form (Polish has three)
 * Changing language reloads the app, so every t() call – even in module-level constants – runs again.
 */
import { createElement, Fragment, type ReactNode } from 'react';
import { pl } from './pl';

export type Lang = 'en' | 'pl';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'pl', label: 'Polski' },
];
const KEY = 'lang';

function detect(): Lang {
  try {
    // The website links to the app with ?lang=pl / ?lang=en so it opens in the language you were reading.
    const fromUrl = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
    if (fromUrl === 'en' || fromUrl === 'pl') {
      localStorage.setItem(KEY, fromUrl);
      return fromUrl;
    }
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'pl') return saved;
  } catch {
    /* storage unavailable */
  }
  return typeof navigator !== 'undefined' && /^pl\b/i.test(navigator.language || '') ? 'pl' : 'en';
}

let current: Lang = detect();
const listeners = new Set<(l: Lang) => void>();

export const lang = () => current;
/** BCP 47 locale for Intl date/number formatting. */
export const locale = () => (current === 'pl' ? 'pl-PL' : 'en-GB');

export function setLang(l: Lang) {
  current = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(l));
  // Reload so every label – including ones built when the code first loads – is re-read in the new language.
  if (typeof location !== 'undefined') location.reload();
}
export function onLangChange(fn: (l: Lang) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
if (typeof document !== 'undefined') document.documentElement.lang = current === 'pl' ? 'pl' : 'en-GB';

type Val = string | number | null | undefined;
type Vars = Val[] | Record<string, Val>;
const missing = new Set<string>();

function lookup(key: string): string {
  if (current === 'en') return key;
  const v = pl[key];
  if (typeof v === 'string') return v;
  if (import.meta.env.DEV && !missing.has(key)) {
    missing.add(key);
    console.warn('[i18n] missing pl:', key);
  }
  return key;
}
const fill = (s: string, vars?: Vars) =>
  vars
    ? s.replace(/\{(\w+)\}/g, (m, k: string) => {
        if (!(k in vars)) return m;
        const v = (vars as Record<string, Val>)[k];
        return v === null || v === undefined ? '' : String(v);
      })
    : s;

/** Translate a plain string. */
export function t(key: string, vars?: Vars): string {
  return fill(lookup(key), vars);
}

/** Translate text whose placeholders {0}, {1}… are React nodes. */
export function tx(key: string, nodes: ReactNode[]): ReactNode {
  const parts = lookup(key).split(/\{(\d+)\}/);
  const out: ReactNode[] = parts.map((p, i) => (i % 2 ? nodes[Number(p)] : p));
  return createElement(Fragment, null, ...out);
}

const plRules = new Intl.PluralRules('pl-PL');
/**
 * Plurals. English: one/other. Polish dictionary entry (key "one|other") holds
 * [one, few, many], e.g. ['{n} wpis', '{n} wpisy', '{n} wpisów'].
 */
export function tp(n: number, one: string, other: string, vars?: Record<string, string | number>): string {
  const v = { n, ...(vars ?? {}) };
  if (current === 'en') return fill(n === 1 ? one : other, v);
  const forms = pl[`${one}|${other}`];
  if (!Array.isArray(forms)) return fill(n === 1 ? one : other, v);
  const rule = Number.isInteger(n) ? plRules.select(n) : 'other';
  const f = rule === 'one' ? forms[0] : rule === 'few' ? forms[1] : rule === 'many' ? forms[2] : (forms[3] ?? forms[1]);
  return fill(f, v);
}
