import { t } from './i18n';

/** The lists every new account starts with (English names; saved in the person's language). */
export const DEFAULT_CATEGORIES: { name: string; emoji: string }[] = [
  { name: 'Groceries', emoji: '🛒' },
  { name: 'Eating out', emoji: '🍔' },
  { name: 'Transport', emoji: '🚆' },
  { name: 'Fuel', emoji: '⛽' },
  { name: 'Bills', emoji: '🧾' },
  { name: 'Shopping', emoji: '🛍️' },
  { name: 'Subscriptions', emoji: '📺' },
  { name: 'Going out', emoji: '🎉' },
  { name: 'Health', emoji: '💊' },
  { name: 'Gifts', emoji: '🎁' },
  { name: 'Other', emoji: '📦' },
];

export const DEFAULT_SOURCES = ['Salary', 'Freelance', 'Limited company', 'Other'];

const ALL_DEFAULTS = [...DEFAULT_CATEGORIES.map((c) => c.name), ...DEFAULT_SOURCES];

/**
 * A category or source name in lower-case English if it's one of the defaults in any
 * language ("Rachunki" → "bills"), otherwise just lower-cased. Lets the built-in
 * matching (bills, subscriptions, other…) work whatever language the lists were made in.
 */
export function canonicalName(name: string): string {
  const lower = name.trim().toLowerCase();
  for (const en of ALL_DEFAULTS) if (t(en).toLowerCase() === lower) return en.toLowerCase();
  return lower;
}

/** Show a default name in the current language ("Bills" → "Rachunki"); names people typed stay as they are. */
export function displayName(name: string): string {
  return ALL_DEFAULTS.includes(name) ? t(name) : name;
}
