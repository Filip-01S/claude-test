// Colour themes (a Premium feature): the accent used for buttons and highlights.
// Saved on this device; applied before first paint in main.tsx.
import { t } from './i18n';

export const ACCENTS = [
  { id: 'ink', label: () => t('Classic'), swatch: 'var(--text)' },
  { id: 'emerald', label: () => t('Emerald'), swatch: '#0e9f6e' },
  { id: 'ocean', label: () => t('Ocean'), swatch: '#2563eb' },
  { id: 'plum', label: () => t('Plum'), swatch: '#7c3aed' },
  { id: 'coral', label: () => t('Coral'), swatch: '#e8590c' },
  { id: 'rose', label: () => t('Rose'), swatch: '#db2777' },
] as const;
export type AccentId = (typeof ACCENTS)[number]['id'];

export function savedAccent(): AccentId {
  try {
    const v = localStorage.getItem('accent');
    return ACCENTS.some((a) => a.id === v) ? (v as AccentId) : 'ink';
  } catch {
    return 'ink';
  }
}

export function applyAccent(id: AccentId) {
  if (id === 'ink') document.documentElement.removeAttribute('data-accent');
  else document.documentElement.setAttribute('data-accent', id);
}

export function saveAccent(id: AccentId) {
  try {
    if (id === 'ink') localStorage.removeItem('accent');
    else localStorage.setItem('accent', id);
  } catch {
    /* private mode */
  }
  applyAccent(id);
}
