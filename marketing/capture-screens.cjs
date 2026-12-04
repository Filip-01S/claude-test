// Captures clean app screenshots for marketing, using made-up data only (no real account).
// Run: npm run marketing (builds the test app, serves it, then runs this).
const { chromium, devices } = require('playwright');
const { mockSupabase, d } = require('../tests/e2e/mock.cjs');
const path = require('node:path');

const BASE = process.env.TEST_BASE || 'http://localhost:4174/claude-test/';
const OUT = path.join(__dirname, 'screens');

// A believable month for a Pole living in the UK, renting and paid on the 28th.
// Notes are what they'd type in that language; the złoty entries carry the app's [x zł @ rate] marker.
const NOTES = {
  en: { mum: 'Money for Mum', flight: 'Ryanair to Kraków', shop: 'Polish shop', gran: 'Gran’s birthday', lunch: 'Lunch with Sam', home: 'Christmas in Poland', fund: 'Emergency fund', rent: 'Rent', phone: 'Phone' },
  pl: { mum: 'Dla mamy', flight: 'Ryanair do Krakowa', shop: 'Polski sklep', gran: 'Urodziny babci', lunch: 'Lunch z Kasią', home: 'Święta w Polsce', fund: 'Poduszka finansowa', rent: 'Czynsz', phone: 'Telefon' },
};
const PL_CATS = ['Jedzenie', 'Na mieście', 'Transport', 'Paliwo', 'Rachunki', 'Zakupy', 'Subskrypcje', 'Wyjścia', 'Zdrowie', 'Prezenty', 'Inne'];
const RATE = 4.98; // demo NBP rate, złoty per £1
function demoDb(lang) {
  const n = NOTES[lang];
  const zl = (note, pln) => [note + ` [${pln.toFixed(2)} zł @ ${RATE}]`, +(pln / RATE).toFixed(2)];
  const cats = [['Groceries', '🛒'], ['Eating out', '🍔'], ['Transport', '🚆'], ['Fuel', '⛽'], ['Bills', '🧾'], ['Shopping', '🛍️'], ['Subscriptions', '📺'], ['Going out', '🎉'], ['Health', '💊'], ['Gifts', '🎁'], ['Other', '📦']]
    .map(([name, emoji], i) => ({ id: 'c' + i, name: lang === 'pl' ? PL_CATS[i] : name, emoji, sort_order: i, created_at: '2026-01-01' }));
  const srcs = (lang === 'pl' ? ['Pensja', 'Zlecenia', 'Inne'] : ['Salary', 'Freelance', 'Other']).map((name, i) => ({ id: 's' + i, name, sort_order: i, created_at: '2026-01-01' }));
  const exp = [];
  let id = 0;
  const month = [
    [0, 'c0', 34.6, 'Tesco'], [0, 'c1', 6.2, 'Pret'], [1, 'c2', 12.4, 'Trainline'], [1, 'c0', 18.9, 'Lidl'], [2, 'c6', 10.99, 'Spotify'],
    [3, 'c1', 24.5, 'Wagamama #friends'], [4, 'c5', 39.99, 'Uniqlo'], [5, 'c7', 31.0, 'Cinema #friends'], [6, 'c0', 52.3, 'Sainsbury’s'],
    [7, 'c3', 48.0, 'Shell'], [8, 'c8', 8.75, 'Boots'], [9, 'c0', 27.15, 'Aldi'], [10, 'c1', 9.8, 'Greggs'], [11, 'c9', 22.0, 'Moonpig'],
  ];
  // This month only: money home in złoty, a flight and the Polish shop.
  const extra = [[0, 'c0', 23.4, n.shop], [1, 'c10', ...zl(n.mum, 500).reverse()], [2, 'c2', 64.98, n.flight], [4, 'c9', ...zl(n.gran, 200).reverse()]];
  const ym = (back) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - back); return x; };
  for (let back = 0; back < 6; back++) {
    for (const [off, c, a, note] of back === 0 ? [...month, ...extra] : month) {
      let date;
      if (back === 0) date = d(-off - 1);
      else { const x = ym(back); x.setDate(Math.min(27, 2 + off * 2)); date = x.toISOString().slice(0, 10); }
      exp.push({ id: 'e' + ++id, amount: back === 0 ? a : +(a * (1 + ((back * 7) % 5) / 20)).toFixed(2), category_id: c, date, note, created_at: 'x' });
    }
    if (back > 0) {
      const x = ym(back); x.setDate(1);
      exp.push({ id: 'e' + ++id, amount: 950, category_id: 'c4', date: x.toISOString().slice(0, 10), note: n.rent, created_at: 'x' });
    }
  }
  const inc = [];
  for (let back = 0; back < 6; back++) {
    const x = ym(back); x.setDate(28);
    if (back > 0) inc.push({ id: 'i' + ++id, amount: 2450, source_id: 's0', date: x.toISOString().slice(0, 10), note: null, created_at: 'x' });
    if (back % 2 === 1) { const y = ym(back); y.setDate(12); inc.push({ id: 'i' + ++id, amount: 320, source_id: 's1', date: y.toISOString().slice(0, 10), note: 'Logo design', created_at: 'x' }); }
  }
  exp.push({ id: 'e' + ++id, amount: 950, category_id: 'c4', date: d(-3), note: n.rent, created_at: 'x' });
  return {
    categories: cats, income_sources: srcs, income: inc.sort((a, b) => b.date.localeCompare(a.date)), expenses: exp.sort((a, b) => b.date.localeCompare(a.date)),
    bills: [
      { id: 'b1', name: n.rent, amount: 950, frequency: 'monthly', next_due: d(26), category_id: 'c4', note: null },
      { id: 'b2', name: 'Council tax', amount: 148, frequency: 'monthly', next_due: d(9), category_id: 'c4', note: null },
      { id: 'b3', name: n.phone, amount: 18, frequency: 'monthly', next_due: d(4), category_id: 'c4', note: null },
      { id: 'b4', name: 'Netflix', amount: 10.99, frequency: 'monthly', next_due: d(12), category_id: 'c6', note: null },
      { id: 'b5', name: 'TV licence', amount: 169.5, frequency: 'yearly', next_due: d(140), category_id: 'c4', note: null },
    ],
    savings_goals: [
      { id: 'g1', name: n.home, target_amount: 900, saved_amount: 610, target_date: d(150), created_at: '2026-01-01' },
      { id: 'g2', name: n.fund, target_amount: 3000, saved_amount: 1150, target_date: d(330), created_at: '2026-01-01' },
    ],
    messages: [], invoices: [], ious: [],
    app_settings: [{ id: 1, paywall_enabled: false, admin_bypass: true, premium_features: [], price_label: '£2.99/month', payment_link: null, portal_link: null }],
    profiles: [{ id: 'u1', email: 'kasia@example.com', display_name: 'Kasia', approved: true, rejected: false, is_admin: false, must_set_password: false, requested_via_app: false, created_at: '2026-01-01T00:00:00Z', approved_at: null, terms_version: '2026-12-04', terms_accepted_at: '2026-12-01T00:00:00Z', age_confirmed: true }],
  };
}

const meta = {
  onboarded: true,
  review_seen: '9999-12',
  month_prefs: { rollDay: 28, rollSpending: false, carryOver: false },
  payday: { enabled: true, items: [{ id: 'pd1', day: 28, weekend: 'before', amount: 2450, sourceId: 's0' }] },
  accounts: [{ id: 'a1', name: 'Current account', type: 'current', balance: 2140.4 }, { id: 'a2', name: 'Easy saver', type: 'savings', balance: 1930 }],
  backup_dismissed: '9999-12',
  pln_entries: true,
  uk_dates: { selfAssessment: true, isa: false, councilTax: true, mot: d(24), carTax: '', tvLicence: d(18), passport: d(230), licence: '' },
};

(async () => {
  for (const lang of ['en', 'pl']) {
    const browser = await chromium.launch({ args: [`--lang=${lang === 'pl' ? 'pl-PL' : 'en-GB'}`], env: { ...process.env, LANG: lang === 'pl' ? 'pl_PL.UTF-8' : 'en_GB.UTF-8', LANGUAGE: lang === 'pl' ? 'pl' : 'en_GB' } });
    for (const scheme of ['light', 'dark']) {
      const ctx = await browser.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 3, viewport: { width: 393, height: 852 }, locale: lang === 'pl' ? 'pl-PL' : 'en-GB', timezoneId: 'Europe/London', colorScheme: scheme });
      await ctx.addInitScript((l) => { try { localStorage.setItem('lang', l); localStorage.setItem('backup-month', '9999-12'); } catch {} }, lang);
      await mockSupabase(ctx, { db: demoDb(lang), meta });
      // The NBP exchange-rate API, answered with the demo rate.
      await ctx.route('https://api.nbp.pl/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ table: 'A', currency: 'funt szterling', code: 'GBP', rates: [{ no: '001/A/NBP/2026', effectiveDate: d(-1), mid: RATE }] }) }));
      const page = await ctx.newPage();
      // Hide the floating + button's shadow clash and any reminders for a tidy shot.
      const shots = [
        ['home', async () => {}],
        ['months', async () => {}],
        ['spending', async () => {}],
        ['bills', async () => {}],
        ['goals', async () => { await page.click('.seg button:nth-child(3), [role="tab"]:has-text("Goals"), [role="tab"]:has-text("Cele")').catch(() => {});
          // Lead with the goals themselves, not net worth (screenshot only).
          await page.addStyleTag({ content: '.networth{display:none!important}' }); }],
        ['add', async () => {
          await page.goto(BASE + '#spending'); await page.reload(); await page.waitForTimeout(600);
          await page.click('.fab'); await page.waitForSelector('.sheet');
          await page.fill('.amount-field input', '12.40');
          await page.fill('input[aria-label="Note"], input[aria-label="Notatka"]', NOTES[lang].lunch);
          await page.waitForTimeout(500);
        }],
        ['pln', async () => {
          await page.goto(BASE + '#spending'); await page.reload(); await page.waitForTimeout(600);
          await page.click('.fab'); await page.waitForSelector('.sheet');
          await page.click('.cur-toggle');
          await page.fill('.amount-field input', '500');
          await page.fill('input[aria-label="Note"], input[aria-label="Notatka"]', NOTES[lang].mum);
          await page.waitForSelector('.fx-line');
          await page.addStyleTag({ content: '.tag-strip{display:none!important}' });
          await page.waitForTimeout(500);
        }],
        ['ukdates', async () => {
          await page.goto(BASE + '#bills'); await page.reload(); await page.waitForTimeout(900);
          await page.evaluate(() => { const el = document.querySelector('.uk-dates'); // Show the UK dates card first, under the page title (screenshot only).
            const parent = el.parentElement; parent.insertBefore(el, parent.children[1]); window.scrollTo(0, 0); });
          await page.waitForTimeout(400);
        }],
      ];
      for (const [name, act] of shots) {
        if (!['add', 'pln', 'ukdates'].includes(name)) { await page.goto(BASE + '#' + name); await page.reload(); await page.waitForTimeout(900); }
        await act();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `${lang}-${scheme}-${name}.png`) });
      }
      await ctx.close();
    }
    await browser.close();
  }
  console.log('Screens saved to marketing/screens/');
})();
