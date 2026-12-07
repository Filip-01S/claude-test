import { t } from './i18n';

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

export function canonicalName(name: string): string {
  const lower = name.trim().toLowerCase();
  for (const en of ALL_DEFAULTS) if (t(en).toLowerCase() === lower) return en.toLowerCase();
  return lower;
}

export function displayName(name: string): string {
  return ALL_DEFAULTS.includes(name) ? t(name) : name;
}
