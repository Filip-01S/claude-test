const ICONS = {
  wallet: {
    en: 'What’s left', pl: 'Ile zostało',
    ink: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H16v2.5"/><rect x="4" y="7.5" width="16" height="12.5" rx="2.5"/><path d="M20 11h-3.5a2.75 2.75 0 0 0 0 5.5H20"/>',
    acc: '<circle cx="16.5" cy="13.75" r="1.2" class="f"/>',
  },
  exchange: {
    en: 'Pounds and złoty', pl: 'Funty i złotówki',
    ink: '<path d="M4 8h15M15.5 4.5 19 8l-3.5 3.5"/>',
    acc: '<path d="M20 16H5M8.5 12.5 5 16l3.5 3.5"/>',
  },
  calendar: {
    en: 'UK dates', pl: 'Terminy w UK',
    ink: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    acc: '<path d="m9 15 2 2 4-4"/>',
  },
  import: {
    en: 'Statement import', pl: 'Import wyciągu',
    ink: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>',
    acc: '<path d="M12 10.5v6.5M9.25 14.25 12 17l2.75-2.75"/>',
  },
  receipt: {
    en: 'Bills', pl: 'Rachunki',
    ink: '<path d="M5.5 3.5h13V21l-2.15-1.5-2.15 1.5-2.2-1.5-2.2 1.5-2.15-1.5L5.5 21z"/><path d="M9 8h6M9 11.5h6"/>',
    acc: '<path d="M9 15h3.5"/>',
  },
  plane: {
    en: 'Trip home', pl: 'Bilety do domu',
    ink: '<path d="M20.5 3.5 3.5 10.5l6.5 3 3 6.5zM10 13.5l10.5-10"/>',
    acc: '<path d="M3.5 20.5c1.5-.6 2.8-1.6 3.8-3"/>',
  },
  target: {
    en: 'Goals', pl: 'Cele',
    ink: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>',
    acc: '<circle cx="12" cy="12" r="1.6" class="f"/>',
  },
  pot: {
    en: 'Savings pot', pl: 'Skarbonka',
    ink: '<path d="M7.5 3.5h9M8.5 3.5v3C6.4 7.6 5 9.7 5 12v6a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-6c0-2.3-1.4-4.4-3.5-5.5v-3"/>',
    acc: '<circle cx="12" cy="14" r="2.75"/>',
  },
  months: {
    en: 'Months', pl: 'Miesiące',
    ink: '<path d="M20.5 13A8.5 8.5 0 1 1 11 3.5"/>',
    acc: '<path d="M14 3.25A8.5 8.5 0 0 1 20.75 10H14z" class="f"/>',
  },
  forecast: {
    en: 'Cash-flow forecast', pl: 'Prognoza przepływów',
    ink: '<path d="M3.5 3.5v15a2 2 0 0 0 2 2h15M7 15.5l3.5-4 3 2.5 3-3.5"/>',
    acc: '<path d="m16.5 10.5 3-3.5" stroke-dasharray="1.2 2.2"/><circle cx="19.75" cy="6.5" r="1.4" class="f"/>',
  },
  debt: {
    en: 'Debt planner', pl: 'Plan spłaty długów',
    ink: '<path d="M3.5 7h4v4h4v4h4v4h5"/>',
    acc: '<path d="M14 4.5 19.5 10M19.5 5.5V10H15"/>',
  },
  invoice: {
    en: 'Invoices', pl: 'Faktury',
    ink: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>',
    acc: '<path d="M14.25 12a2 2 0 0 0-3.6-1.2c-.4.6-.4 1.4-.4 2.2v3.5M9 14h3.5M9 16.5h5.5"/>',
  },
  household: {
    en: 'Shared household', pl: 'Wspólny budżet domowy',
    ink: '<path d="M3.5 11 12 4l8.5 7M5.5 9.5V20h13V9.5"/>',
    acc: '<path d="M12 17.25s-3-1.8-3-3.7a1.55 1.55 0 0 1 3-.75 1.55 1.55 0 0 1 3 .75c0 1.9-3 3.7-3 3.7z" class="f"/>',
  },
  camera: {
    en: 'Receipt photos', pl: 'Zdjęcia paragonów',
    ink: '<path d="M3.5 8.5a2 2 0 0 1 2-2h2l1.5-2h6l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    acc: '<circle cx="12" cy="13" r="3.5"/>',
  },
  bell: {
    en: 'Reminders', pl: 'Przypomnienia',
    ink: '<path d="M6 16v-5a6 6 0 0 1 9.2-5.1M18 11v5l1.5 2h-15L6 16M10 20.5a2 2 0 0 0 4 0"/>',
    acc: '<circle cx="18" cy="6" r="2.5" class="f"/>',
  },
  'price-rise': {
    en: 'Price-rise alerts', pl: 'Alerty o podwyżkach',
    ink: '<path d="M3.5 10.5V5A1.5 1.5 0 0 1 5 3.5h5.5l6.5 6.5a1.5 1.5 0 0 1 0 2.1l-4.9 4.9a1.5 1.5 0 0 1-2.1 0z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    acc: '<path d="M18.75 21.5v-6M16.25 18l2.5-2.5 2.5 2.5"/>',
  },
  sparkle: {
    en: 'Year in review', pl: 'Podsumowanie roku',
    ink: '<path d="m10 3.5 1.6 4.9 4.9 1.6-4.9 1.6L10 16.5l-1.6-4.9L3.5 10l4.9-1.6z"/>',
    acc: '<path d="m18 14 .9 2.6 2.6.9-2.6.9L18 21l-.9-2.6-2.6-.9 2.6-.9z" class="f"/>',
  },
  lock: {
    en: 'Never sees your bank login', pl: 'Nie zna loginu do banku',
    ink: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3"/>',
    acc: '<path d="M12 15v2.25"/>',
  },
  shield: {
    en: 'End-to-end encryption', pl: 'Szyfrowanie end-to-end',
    ink: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/>',
    acc: '<circle cx="12" cy="10.5" r="1.9"/><path d="M12 12.4v3.1"/>',
  },
  'no-ads': {
    en: 'No ads', pl: 'Bez reklam',
    ink: '<path d="M4 10v4h3l7 4.5v-13L7 10zM17.5 9.5a3.5 3.5 0 0 1 0 5"/>',
    acc: '<path d="m3 3 18 18"/>',
  },
  'no-tracking': {
    en: 'No tracking', pl: 'Bez śledzenia',
    ink: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    acc: '<path d="M4 20 20 4"/>',
  },
  export: {
    en: 'Export or delete', pl: 'Eksport lub usunięcie',
    ink: '<path d="M4 14v4.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V14"/>',
    acc: '<path d="M12 3v12M7.5 10.5 12 15l4.5-4.5"/>',
  },
  'face-id': {
    en: 'Face ID lock', pl: 'Blokada Face ID',
    ink: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9.5v1M15 9.5v1M12.5 9.5V13h-1"/>',
    acc: '<path d="M9 15.5a4 4 0 0 0 6 0"/>',
  },
  offline: {
    en: 'Works offline', pl: 'Działa offline',
    ink: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 10a4 4 0 0 1-.5 8.5z"/>',
    acc: '<path d="m9.5 14 2 2 3.5-3.5"/>',
  },
  language: {
    en: 'English and Polish', pl: 'Po polsku i po angielsku',
    ink: '<path d="M4 4.5h9.5A1.5 1.5 0 0 1 15 6v6a1.5 1.5 0 0 1-1.5 1.5H8L5 16v-2.5H4A1.5 1.5 0 0 1 2.5 12V6A1.5 1.5 0 0 1 4 4.5z"/>',
    acc: '<path d="M17.5 9H20a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 20 18h-1v2.5L16 18h-4.5a1.5 1.5 0 0 1-1.5-1.5v-.5"/>',
  },
  'add-to-home': {
    en: 'Add to home screen', pl: 'Do ekranu początkowego',
    ink: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    acc: '<path d="M12 7.5V13M9.25 10.25h5.5"/>',
  },
};

const ACCENT = '#12b76a';

function symbol(id, ic) {
  const acc = ic.acc
    .replace(/ class="f"/g, ' style="fill:var(--ic-accent,#12b76a);stroke:none"')
    .replace(/<(path|circle|rect)(?![^>]*style=)/g, '<$1 style="stroke:var(--ic-accent,#12b76a)"');
  return `<symbol id="i-${id}" viewBox="0 0 24 24">${ic.ink}${acc}</symbol>`;
}

function sprite() {
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${Object.entries(ICONS).map(([k, v]) => symbol(k, v)).join('')}</svg>`;
}

function standalone(ic, ink = '#0b0b0c', accent = ACCENT, size = 24) {
  const acc = ic.acc.replace(/ class="f"/g, ` fill="${accent}" stroke="none"`).replace(/<(path|circle|rect)(?![^>]*fill=)/g, `<$1 stroke="${accent}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic.ink}${acc}</svg>\n`;
}

module.exports = { ICONS, ACCENT, sprite, standalone };
