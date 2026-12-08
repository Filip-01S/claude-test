const { chromium, devices } = require('playwright');
const { mockSupabase, sampleDb, withPlans, d, m } = require('./mock.cjs');
const { AxeBuilder } = require('@axe-core/playwright');

const BASE = process.env.TEST_BASE || 'http://localhost:4173/claude-test/';
let failures = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (!c) failures++;
};
const phone = { ...devices['iPhone 15'], locale: 'en-GB', timezoneId: 'Europe/London' };
function errorsOf(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text()) && errs.push(m.text()));
  return errs;
}

async function test(name, fn) {
  try {
    await fn();
  } catch (e) {
    failures++;
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`);
  }
}

(async () => {
  const browser = await chromium.launch();
  const newCtx = (o = {}) => browser.newContext({ ...phone, ...o });

  await test('website in front of the app', async () => {
    const ctx = await newCtx();
    await ctx.route('**/rest/v1/rpc/public_pricing', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      paywall: true, open_signups: true, trial_days: 7,
      plans: { plus: { name: 'Plus', monthly: 2.99, yearly: 29.99 }, pro: { enabled: true, name: 'Pro', monthly: 5.99, yearly: null } },
      features: { import: 'plus', forecast: 'plus', debt: 'pro' },
    }) }));
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForURL(/\/welcome\/$/);
    await page.waitForSelector('.hero h1');
    ok(await page.isVisible('h1:has-text("Know what’s left.")'), 'site: new visitor sees the website first');
    ok(await page.isVisible('#pricing') && await page.isVisible('#account') && await page.isVisible('#contact'), 'site: pricing, account and contact sections');
    ok(!(await page.isVisible('[lang="pl"].lead')), 'site: one language at a time');
    await page.waitForSelector('.plans .plan:nth-child(3)');
    ok(await page.isVisible('.plans .plan:has-text("Pro"):has-text("£5.99")'), 'site: live plans and prices from the admin settings');
    ok(await page.isVisible('.plans .plan:has-text("Pro"):has-text("Debt payoff planner")'), 'site: features listed under the right plan');
    ok(await page.isVisible('text=7-day free trial'), 'site: trial shown');
    ok(await page.isVisible('.steps h3:has-text("Start using it")') && !(await page.isVisible('.steps h3:has-text("Get approved")')), 'site: open sign-ups, no approval step');
    await page.click('[data-set-lang="pl"]');
    ok(await page.isVisible('h1:has-text("Wiesz, ile zostało.")'), 'site: switches to Polish');
    ok(await page.isVisible('.plans .plan:has-text("£2,99")'), 'site: Polish price format');
    ok((await page.getAttribute('.hero .btn-green', 'href')).includes('?app&signup&lang=pl'), 'site: sign-up link carries the language');
    const imgs = await page.$$eval('.feature-shot img', (els) => els.filter((i) => i.offsetParent).map((i) => i.src));
    ok(imgs.length === 6, 'site: six feature screenshots');
    await page.click('.hero .btn-green');
    await page.waitForSelector('.login-intro');
    ok(await page.isVisible('.login-heading:has-text("Poproś o konto")'), 'site: get an account opens the sign-up form, in Polish');
    ok(await page.isVisible('.login-foot a[href$="welcome/"]'), 'login: links back to the website');
    await page.goto(BASE);
    await page.waitForSelector('input[type=email]');
    ok(!page.url().includes('welcome'), 'site: returning visitor goes straight to the app');
    ok(errs.length === 0, `site: no console errors (${errs.join('; ')})`);
    await ctx.close();
  });

  await test('Polish guides', async () => {
    const ctx = await newCtx();
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + 'welcome/');
    await page.click('#guides a:has-text("Council tax")');
    await page.waitForSelector('h1');
    ok((await page.textContent('h1')).includes('Council tax po polsku'), 'guides: website links to a guide');
    ok((await page.getAttribute('html', 'lang')) === 'pl', 'guides: page is marked as Polish');
    ok((await page.$$('details')).length >= 3, 'guides: FAQ shown');
    const ld = JSON.parse(await page.textContent('script[type="application/ld+json"]'));
    ok(ld['@graph'].some((x) => x['@type'] === 'FAQPage'), 'guides: FAQ structured data for search');
    ok((await page.$$('a[href^="https://www.gov.uk/"]')).length >= 2, 'guides: gov.uk sources linked');
    const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    ok(/Manrope/.test(font), 'guides: styles loaded');
    await page.click('.g-crumbs a');
    ok((await page.$$('.g-list li')).length === 6, 'guides: index lists all guides');
    const sitemap = await (await page.request.get(BASE + 'sitemap.xml')).text();
    ok(sitemap.includes('poradniki/emergency-tax/'), 'guides: in the sitemap');
    ok(errs.length === 0, `guides: no console errors (${errs.join('; ')})`);
    await ctx.close();
  });

  await test('logged out', async () => {
    const ctx = await newCtx();
    const signups = [];
    await ctx.addInitScript(() => { localStorage.setItem('storage-notice-ok', '1'); localStorage.setItem('seen-site', '1'); });
    await ctx.route('**/auth/v1/signup**', (r) => {
      signups.push(JSON.parse(r.request().postData()));
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'n', email: 'sam@example.com', aud: 'authenticated' }) });
    });
    const rest = [];
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    page.on('request', (r) => r.url().includes('/rest/v1/') && !r.url().includes('/rpc/signups_open') && rest.push(r.url()));
    await page.goto(BASE);
    await page.waitForSelector('input[type=email]');
    ok(await page.isVisible('text=never sees your bank login'), 'login: intro tagline shown');
    ok(!(await page.isVisible('.tabbar')), 'login: app not rendered');
    ok(!(await page.isVisible('.captcha')), 'login: no captcha unless configured');

    await page.click('.login-foot button:has-text("Terms")');
    await page.waitForSelector('.legal h1:has-text("Terms of use")');
    ok((await page.textContent('.legal')).includes('not financial, tax, legal or investment advice'), 'terms: not-advice clause');
    ok(page.url().endsWith('#terms'), 'terms: deep-linkable');
    await page.click('.legal button:has-text("privacy notice")');
    await page.waitForSelector('.legal h1:has-text("Privacy notice")');
    const privacy = await page.textContent('.legal');
    ok(/30 days/.test(privacy) && /ico\.org\.uk/.test(privacy) && /lawful basis/i.test(privacy), 'privacy: complaints, ICO and lawful basis covered');
    ok(/technical access/.test(privacy), 'privacy: honest about operator database access');
    await page.click('.legal-back');
    await page.waitForSelector('input[type=email]');

    const recovers = [];
    await ctx.route('**/auth/v1/recover**', (r) => { recovers.push(JSON.parse(r.request().postData())); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
    await page.click('button:has-text("Forgot password?")');
    ok((await page.textContent('.error-text')).includes('Type your email first'), 'forgot password: asks for the email first');
    await page.fill('input[type=email]', 'sam@example.com');
    await page.click('button:has-text("Forgot password?")');
    await page.waitForSelector('.ok-text');
    ok(recovers[0]?.email === 'sam@example.com' && (await page.textContent('.ok-text')).includes('reset the password'), 'forgot password: reset email requested');

    await page.click('button:has-text("Request access")');
    await page.fill('input[aria-label="Your name"]', 'Sam');
    await page.fill('input[type=email]', 'sam@example.com');
    await page.fill('input[aria-label="Password"]', 'a-long-password-1');
    await page.fill('input[aria-label="Confirm password"]', 'a-long-password-1');
    await page.click('button.btn.primary');
    await page.waitForTimeout(400);
    ok(signups.length === 0, 'request: blocked until terms/18+ box is ticked');
    await page.check('.check-row input');
    await page.click('button.btn.primary');
    await page.waitForSelector('.ok-text');
    ok(signups[0]?.data?.terms_version === '2026-12-04' && signups[0]?.data?.signup === 'app', 'request: terms version sent with sign-up');
    ok(rest.length === 0, `logged out: no data requests (${rest.length})`);
    ok(errs.length === 0, `logged out: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('set password', async () => {
    const ctx = await newCtx();
    const { db } = await mockSupabase(ctx, { profile: { must_set_password: true } });
    const bodies = [];
    await ctx.route('**/auth/v1/user', (r) => {
      if (r.request().method() !== 'PUT') return r.fallback();
      const b = JSON.parse(r.request().postData());
      bodies.push(b);
      if (b.current_password !== 'Temp-pass-123') return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'current_password_mismatch', msg: 'Current password required when setting new password.' }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'u1', email: 'me@example.com' }) });
    });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('input[aria-label="Temporary password"]');
    await page.fill('input[aria-label="Temporary password"]', 'wrong-one');
    await page.fill('input[aria-label="New password"]', 'My-new-password-1');
    await page.fill('input[aria-label="Confirm new password"]', 'My-new-password-1');
    await page.click('button:has-text("Save password")');
    await page.waitForSelector('.error-text');
    ok(/temporary password isn't right/.test(await page.textContent('.error-text')), 'set password: wrong temporary password explained');
    await page.fill('input[aria-label="Temporary password"]', 'Temp-pass-123');
    await page.click('button:has-text("Save password")');
    await page.waitForFunction(() => !document.querySelector('input[aria-label="Temporary password"]'));
    ok(bodies.at(-1).password === 'My-new-password-1' && bodies.at(-1).current_password === 'Temp-pass-123', 'set password: sends the current password with the new one');
    ok(db.profiles[0].must_set_password === false, 'set password: done, into the app');
    await ctx.close();
  });

  await test('terms gate', async () => {
    const ctx = await newCtx();
    const m = await mockSupabase(ctx, { profile: { terms_version: null, terms_accepted_at: null, age_confirmed: false } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('text=Before you start');
    ok(!(await page.isVisible('.tabbar')), 'terms gate: app hidden until terms accepted');
    ok(await page.isDisabled('button:has-text("Agree and continue")'), 'terms gate: needs the box ticking');
    await page.check('.check-row input');
    await page.click('button:has-text("Agree and continue")');
    await page.waitForSelector('.tabbar');
    ok(m.rpcCalls.some((c) => c.fn === 'accept_terms' && c.args.version === '2026-12-04'), 'terms gate: accept_terms called');
    await ctx.close();
  });

  await test('before migration 004', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    for (const p of db.profiles) {
      delete p.terms_version;
      delete p.terms_accepted_at;
      delete p.age_confirmed;
    }
    delete db.messages;
    await mockSupabase(ctx, { db });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForSelector('.tabbar');
    ok(true, 'pre-004: app opens without the terms gate');
    const admin = await ctx.newPage();
    errs.push(...errorsOf(admin));
    await admin.goto(BASE + '#admin');
    await admin.waitForSelector('.admin-stats');
    ok(!(await admin.isVisible('#two-factor')), 'pre-004: admin works without two-factor');
    ok(!(await admin.isVisible('#inbox')), 'pre-004: no inbox when messages table missing');
    ok(errs.length === 0, `pre-004: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('two-factor sign-in', async () => {
    const ctx = await newCtx();
    const m = await mockSupabase(ctx, { mfa: { verified: false } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('text=Enter your code');
    ok(!(await page.isVisible('.tabbar')), '2FA: app hidden until code entered');
    await page.fill('.code-input', '000000');
    await page.click('button:has-text("Continue")');
    await page.waitForSelector('.error-text');
    ok(!(await page.isVisible('.tabbar')), '2FA: wrong code refused');
    await page.fill('.code-input', '123456');
    await page.click('button:has-text("Continue")');
    await page.waitForSelector('.tabbar');
    ok(m.mfaCalls.some((c) => c.endsWith('/verify')), '2FA: correct code lets you in');
    await ctx.close();
  });

  await test('admin needs two-factor + inbox', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    db.profiles.push({ id: 'p2', email: 'sam@example.com', display_name: 'Sam', approved: false, rejected: false, is_admin: false, must_set_password: false, requested_via_app: true, created_at: '2026-11-30T00:00:00Z', approved_at: null, terms_version: '2026-12-04' });
    const old = new Date(Date.now() - 25 * 86400e3).toISOString();
    db.messages = [
      { id: 'm1', user_id: 'p2', kind: 'complaint', body: 'Still waiting for approval', status: 'open', reply: null, created_at: old, acknowledged_at: null, resolved_at: null },
      { id: 'm2', user_id: 'p2', kind: 'feedback', body: 'Love it', status: 'open', reply: null, created_at: new Date().toISOString(), acknowledged_at: null, resolved_at: null },
    ];
    const m = await mockSupabase(ctx, { db });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#admin');
    await page.waitForSelector('#two-factor');
    ok(!(await page.isVisible('.admin-stats')), 'admin: locked behind two-factor');
    await page.click('button:has-text("Set up two-factor")');
    await page.waitForSelector('img.qr');
    ok((await page.textContent('.secret')) === 'JBSWY3DPEHPK3PXP', 'admin: QR and secret shown');
    ok(await page.$eval('img.qr', (i) => i.complete && i.naturalWidth > 0), 'admin: QR image actually renders');
    await page.fill('.code-input', '123456');
    await page.click('#two-factor button:has-text("Turn on")');
    await page.waitForSelector('.admin-stats');
    ok(m.mfaCalls.some((c) => c === 'POST /factors') && m.mfaCalls.some((c) => c.endsWith('/verify')), 'admin: enrol + verify, then admin opens');
    await page.waitForSelector('#inbox .msg');
    const inbox = await page.textContent('#inbox');
    ok(/acknowledge in 5d/.test(inbox), 'inbox: 30-day clock shown for complaint');
    ok(inbox.includes('sam@example.com'), 'inbox: sender shown');
    await page.fill('#inbox .msg:first-child textarea', 'Approved now, sorry!');
    await page.click('#inbox .msg:first-child button:has-text("Acknowledge")');
    await page.waitForFunction(() => document.querySelector('#inbox')?.textContent.includes('Your reply'));
    ok(m.rpcCalls.some((c) => c.fn === 'admin_update_message' && c.args.target === 'm1' && c.args.reply_text === 'Approved now, sorry!'), 'inbox: acknowledge with reply');
    ok(errs.length === 0, `admin: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('settings: contact, two-factor card, delete account', async () => {
    const ctx = await newCtx();
    const m = await mockSupabase(ctx, { mfa: { verified: true } });
    const page = await ctx.newPage();
    await page.goto(BASE + '#settings');
    await page.click('#settings-security .sgroup-head');
    ok((await page.textContent('#two-factor')).includes('On'), 'settings: two-factor shows on');
    ok((await page.textContent('#settings-security .row-sub')).includes('Two-factor on'), 'settings: group summary shows two-factor on');
    const pwPuts = [];
    page.on('request', (r) => r.method() === 'PUT' && r.url().includes('/auth/v1/user') && JSON.parse(r.postData()).password && pwPuts.push(JSON.parse(r.postData())));
    await page.click('#change-password button:has-text("Change password")');
    await page.fill('#change-password input[aria-label="New password"]', 'another-long-pass');
    await page.fill('#change-password input[aria-label="Confirm new password"]', 'another-long-pas');
    ok(await page.isDisabled('#change-password button:has-text("Save new password")'), 'change password: needs both to match');
    await page.fill('#change-password input[aria-label="Confirm new password"]', 'another-long-pass');
    await page.click('#change-password button:has-text("Save new password")');
    await page.waitForSelector('#change-password button:has-text("Change password")');
    ok(pwPuts[0]?.password === 'another-long-pass', 'change password: saved');
    await page.click('#settings-help .sgroup-head');
    await page.waitForSelector('#contact');
    await page.click('#contact button:has-text("Write a message")');
    await page.selectOption('.sheet select', 'privacy');
    await page.fill('.sheet textarea', 'Please send me a copy of my data');
    await page.click('.sheet button:has-text("Send")');
    await page.waitForSelector('#contact .msg');
    ok(m.db.messages.length === 1 && m.db.messages[0].kind === 'privacy', 'contact: message saved');
    ok((await page.textContent('#contact')).includes('Sent'), 'contact: shows in your messages');

    await page.click('#settings-account .sgroup-head');
    await page.click('button:has-text("Delete my account")');
    await page.fill('.sheet input[type=email]', 'wrong@example.com');
    ok(await page.isDisabled('.sheet button:has-text("Delete for good")'), 'delete: needs your exact email');
    await page.fill('.sheet input[type=email]', 'me@example.com');
    await page.click('.sheet button:has-text("Delete for good")');
    await page.waitForSelector('input[type=password]');
    ok(m.rpcCalls.some((c) => c.fn === 'delete_my_account'), 'delete: account deleted and signed out');
    await ctx.close();
  });

  await test('money features', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    db.bills.push({ id: 'b-auto', name: 'Netflix', amount: 10.99, frequency: 'monthly', next_due: d(-2), category_id: 'c6', note: null });
    const meta = {
      auto_bills: ['b-auto'],
      payday: { enabled: true, items: [{ id: 'pd1', day: 28, weekend: 'none', amount: 1500, sourceId: 's0', auto: true, autoFrom: d(-40) }] },
      targets: { budgets: { c0: 200 }, keepPct: 10, rollover: true },
      onboarded: true,
    };
    const m = await mockSupabase(ctx, { db, meta });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForSelector('.hero-tiles');
    await page.waitForTimeout(1500);
    const tiles = await page.textContent('.hero-tiles');
    ok(/Safe today/.test(tiles) && /Payday/.test(tiles) && /days/.test(tiles) && /Bills due/.test(tiles), 'dashboard: safe today, payday and bills tiles');
    await page.click('.hero-tile:has-text("Safe today")');
    ok(/bills due/.test(await page.textContent('.safe-line')), 'dashboard: tapping "Safe today" explains the figure');
    ok(await page.isVisible('.catbars'), 'dashboard: compact category bars');
    ok(m.db.expenses.some((e) => e.note === 'Netflix' && e.date === d(-2) && /^[0-9a-f-]{36}$/.test(e.id)), 'auto bill: logged on its due date with a stable id');
    ok(m.db.bills.find((b) => b.id === 'b-auto').next_due > d(0), 'auto bill: due date moved on');
    ok(m.db.income.some((i) => i.amount === 1500 && i.note === 'Pay'), 'auto pay: payday logged as income');
    ok(m.session.user.user_metadata.payday.items[0].autoFrom > d(0), 'auto pay: remembers where it got to');
    const before = m.db.expenses.length;
    await page.reload();
    await page.waitForSelector('.hero-tiles');
    await page.waitForTimeout(1200);
    ok(m.db.expenses.length === before, 'auto entries: not added twice on reload');

    await page.click('.tabbar button:has-text("Bills")');
    await page.waitForSelector('text=Spotted regular payments');
    const spotted = await page.textContent('.page');
    ok(/Spotify/.test(spotted) && /PureGym/.test(spotted), 'bills: subscriptions spotted from spending');
    await page.click('li:has-text("Spotify") button:has-text("Add as bill")');
    await page.waitForFunction(() => !document.querySelector('.page')?.textContent.includes('Spotted regular payments') || ![...document.querySelectorAll('li')].some((l) => l.textContent.includes('Spotify') && l.textContent.includes('Add as bill')));
    ok(m.db.bills.some((b) => b.name === 'Spotify' && b.frequency === 'monthly'), 'bills: spotted payment added as a bill');
    ok((await page.textContent('.page')).includes('logs itself'), 'bills: automatic bill labelled');

    await page.click('.tabbar button:has-text("Savings")');
    await page.click('button:has-text("Targets")');
    await page.waitForSelector('text=Carry over what');
    ok(/from last month/.test(await page.textContent('.targets')), 'targets: carry-over shown');
    await page.click('.tabbar button:has-text("Home")');
    await page.click('.settings-btn');
    await page.waitForSelector('.sgroup');
    ok(!(await page.isVisible('#payday-settings')), 'settings: groups start folded');
    await page.click('#settings-pay .sgroup-head');
    ok(await page.isVisible('#payday-settings'), 'settings: a group opens on tap');
    ok(errs.length === 0, `money: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('planning features', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    [[3, 10.99], [2, 10.99], [1, 10.99]].forEach(([mo, a], i) => db.expenses.push({ id: 'nf' + i, amount: a, category_id: 'c6', date: m(mo, 5), note: 'NETFLIX.COM', created_at: 'x' }));
    db.expenses.push({ id: 'nf9', amount: 12.99, category_id: 'c6', date: d(-3), note: 'NETFLIX.COM', created_at: 'x' });
    db.bills.push({ id: 'b-nf', name: 'Netflix', amount: 10.99, frequency: 'monthly', next_due: d(27), category_id: 'c6', note: null });
    db.bills.push({ id: 'b-tv', name: 'TV licence', amount: 174.5, frequency: 'yearly', next_due: d(40), category_id: 'c4', note: null });
    const meta = {
      onboarded: true,
      accounts: [
        { id: 'cur', name: 'Current', type: 'current', balance: 300, updated: d(0) },
        { id: 'cc', name: 'Barclaycard', type: 'credit', balance: 1800, updated: d(0), apr: 24.9, minPayment: 45 },
        { id: 'st', name: 'Store card', type: 'credit', balance: 300, updated: d(0), apr: 9.9, minPayment: 20 },
      ],
      debt_plan: { monthly: 300 },
    };
    const mk = await mockSupabase(ctx, { db, meta });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForSelector('.forecast');
    ok(await page.isVisible('.forecast-chart'), 'forecast: chart on Home');
    ok(/Lowest point|overdrawn/.test(await page.textContent('.forecast')), 'forecast: lowest point or overdraft warning');
    const rise = await page.textContent('.price-rise');
    ok(/NETFLIX\.COM went up/.test(rise) && /£10\.99 → £12\.99/.test(rise) && /£24\.00 more a year/.test(rise), 'price rise: spotted with yearly cost');
    await page.click('.price-rise button:has-text("Update bill")');
    await page.waitForSelector('.price-rise', { state: 'detached' });
    ok(mk.db.bills.find((b) => b.id === 'b-nf').amount === 12.99, 'price rise: bill updated in one tap');

    await page.click('.tabbar button:has-text("Bills")');
    await page.click('.pot button:has-text("Start a yearly bills pot")');
    await page.waitForSelector('.pot-figures');
    ok(/£14\.54/.test(await page.textContent('.pot')), 'bills pot: monthly set-aside for a yearly bill');
    ok(!/NETFLIX/.test(await page.textContent('.page')) || !(await page.isVisible('li:has-text("NETFLIX.COM") button:has-text("Add as bill")')), 'spotted payments: an existing bill is recognised');

    await page.click('.tabbar button:has-text("Savings")');
    await page.click('.savings-tabs button:has-text("Debt")');
    await page.waitForSelector('.debt-compare');
    const debt = await page.textContent('.debt-compare');
    ok(/Highest interest first/.test(debt) && /Smallest first/.test(debt) && /\d{4}/.test(debt), 'debt planner: both orders with a debt-free date');
    ok(await page.isVisible('.debt-result.best'), 'debt planner: cheaper order highlighted');
    ok(errs.length === 0, `planning: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('premium', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    db.profiles[0].is_admin = false;
    db.app_settings[0].paywall_enabled = true;
    const mk = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    await ctx.route('https://buy.stripe.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Stripe checkout</h1>' }));
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForSelector('.premium-teaser');
    ok(/Cash-flow forecast/.test(await page.textContent('.premium-teaser')), 'premium: forecast locked behind a teaser on Home');
    ok(await page.isVisible('.premium-chip'), 'premium: Go Premium button in the top bar for free users');
    ok(await page.isVisible('.premium-teaser .teaser-lock'), 'premium: teaser shows a locked preview');
    await page.click('.premium-teaser button');
    await page.waitForSelector('.upgrade');
    ok(/£2\.99\/month/.test(await page.textContent('.upgrade')) && /14 days/.test(await page.textContent('.upgrade')), 'upgrade: price and 14-day right shown before paying');
    ok(await page.isDisabled('.upgrade .btn.primary.wide'), 'upgrade: needs the consent box');
    await page.check('.upgrade .check-row input');
    await ctx.route('https://checkout.stripe.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Stripe checkout</h1>' }));
    await Promise.all([page.waitForURL(/checkout\.stripe\.com/), page.click('.upgrade .btn.primary.wide')]);
    const call = mk.billing.calls.at(-1);
    ok(call?.action === 'checkout' && call.lang === 'en' && /^Bearer /.test(call.auth || ''), 'upgrade: asks the server for a Checkout page, signed in');
    mk.billing.reply = () => ({ status: 503, body: { error: 'not_configured' } });
    await page.goto(BASE);
    await page.click('.premium-teaser button');
    await page.check('.upgrade .check-row input');
    await Promise.all([page.waitForURL(/buy\.stripe\.com/), page.click('.upgrade .btn.primary.wide')]);
    const u = new URL(page.url());
    ok(u.searchParams.get('client_reference_id') === 'u1' && u.searchParams.get('prefilled_email') === 'me@example.com', 'upgrade: falls back to the payment link with the account id');
    mk.billing.reply = () => ({ status: 409, body: { error: 'already_subscribed' } });
    await page.goto(BASE);
    await page.click('.premium-teaser button');
    await page.check('.upgrade .check-row input');
    await page.click('.upgrade .btn.primary.wide');
    await page.waitForSelector('.upgrade [role=alert]');
    ok(/already have this plan/.test(await page.textContent('.upgrade [role=alert]')), 'upgrade: no second subscription');
    mk.billing.reply = (a) => ({ status: 200, body: { url: a === 'portal' ? 'https://billing.stripe.com/p/session/test_kasa' : 'https://checkout.stripe.com/c/pay/test_kasa' } });
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.waitForSelector('.premium-card');
    ok(/Free plan/.test(await page.textContent('.premium-card')), 'settings: shows free plan with an upgrade button');
    await page.click('.tabbar button:has-text("Spending")');
    ok(await page.isVisible('button[title*="Import"] .lock-badge'), 'premium: import button shows a Premium lock');
    await page.click('button[title*="Import"]');
    await page.waitForSelector('.upgrade');
    ok(true, 'premium: import opens the upgrade screen when locked');
    await page.goto('about:blank');
    await page.evaluate(() => {}).catch(() => {});
    await page.goto(BASE);
    await page.evaluate(() => { localStorage.setItem('premium-nudge-at', '0'); localStorage.setItem('premium-opens', '2'); });
    await page.goto('about:blank');
    await page.goto(BASE);
    await page.waitForSelector('.upgrade', { timeout: 8000 });
    ok(/Get more out of Kasa Finance/.test(await page.textContent('.upgrade')), 'premium: occasional reminder pops up for free users');
    await page.click('.upgrade button:has-text("Not now")');
    await page.goto('about:blank');
    await page.goto(BASE);
    await page.waitForTimeout(5000);
    ok(!(await page.isVisible('.upgrade')), 'premium: reminder not shown again the same week');
    mk.db.profiles[0].premium_source = 'admin';
    mk.db.profiles[0].premium_until = new Date(Date.now() + 30 * 864e5).toISOString();
    await page.goto('about:blank');
    await page.goto(BASE);
    await page.waitForSelector('.hero-tiles');
    await page.waitForTimeout(800);
    ok(!(await page.isVisible('.premium-teaser')), 'premium: unlocked once Premium is given');
    ok(!(await page.isVisible('.premium-chip')), 'premium: no Go Premium button once Premium');
    await page.goto('about:blank');
    await page.goto(BASE + '#premium-thanks');
    await page.waitForSelector('.upgrade-star.celebrate');
    ok(/Thank you for supporting Kasa Finance/.test(await page.textContent('.sheet, [role=dialog]')), 'premium: welcome pop-up after paying');
    await page.click('button:has-text("Start exploring")');
    Object.assign(mk.db.profiles[0], { premium_source: 'stripe', stripe_status: 'past_due', stripe_customer_id: 'cus_test' });
    await ctx.route('https://billing.stripe.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Stripe portal</h1>' }));
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.waitForSelector('.premium-card');
    ok(/payment didn’t go through/.test(await page.textContent('.premium-card')), 'settings: failed renewal warning');
    await Promise.all([page.waitForURL(/billing\.stripe\.com\/p\/session/), page.click('.premium-card button:has-text("Update card")')]);
    ok(mk.billing.calls.at(-1)?.action === 'portal', 'settings: opens the signed-in customer portal');
    ok(errs.filter((e) => !/localStorage/.test(e)).length === 0, `premium: no console errors ${errs.join(' | ')}`);
    await ctx.close();

    const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-GB' });
    const db2 = sampleDb();
    db2.app_settings[0].paywall_enabled = true;
    db2.profiles.push({ id: 'p2', email: 'sam@example.com', display_name: 'Sam', approved: true, rejected: false, is_admin: false, must_set_password: false, requested_via_app: true, created_at: '2026-11-30T00:00:00Z', approved_at: null, terms_version: '2026-12-04' });
    const m2 = await mockSupabase(c2, { db: db2, meta: { onboarded: true }, mfa: { verified: true } });
    const p2 = await c2.newPage();
    await p2.goto(BASE);
    await p2.waitForSelector('.hero-tiles');
    await p2.waitForTimeout(600);
    ok(!(await p2.isVisible('.premium-teaser')), 'admin: has Premium features via bypass');
    await p2.goto('about:blank');
    await p2.goto(BASE + '#admin');
    await p2.waitForSelector('#premium-admin');
    await p2.click('#premium-admin .check-row:has-text("Year in review") input');
    await p2.click('#premium-admin button[aria-label="Admins always have Premium"]');
    await p2.click('#premium-admin button:has-text("Save premium settings")');
    await p2.waitForFunction(() => document.querySelector('#premium-admin button.btn.primary')?.disabled);
    ok(m2.db.app_settings[0].admin_bypass === false && !m2.db.app_settings[0].premium_features.includes('year_review'), 'admin: paywall settings saved');
    await p2.click('.admin-open:has-text("Sam")');
    await p2.click('.sheet button:has-text("+1 year")');
    await p2.waitForFunction(() => document.querySelector('.sheet')?.textContent.includes('until'));
    ok(m2.db.profiles.find((x) => x.id === 'p2').premium_source === 'admin', 'admin: gave a user a year of Premium');

    await p2.goto('about:blank');
    await p2.goto(BASE + '#admin');
    await p2.waitForSelector('.admin-open-page');
    ok((await p2.getAttribute('.admin-open-page a', 'href')).endsWith('/admin/'), 'admin: links to the admin page');
    await p2.click('button[aria-label="Preview the app as a free user"]');
    await p2.goto('about:blank');
    await p2.goto(BASE);
    await p2.waitForSelector('.preview-banner');
    await p2.click('.preview-banner button:has-text("Stop preview")');
    await p2.waitForSelector('.preview-banner', { state: 'detached' });
    ok(true, 'preview: banner shows and stops');

    const adm = await c2.newPage();
    const admErrs = errorsOf(adm);
    await adm.goto(BASE + 'admin/');
    await adm.waitForSelector('.login-card input[type="password"]');
    ok(/separate sign-in/.test(await adm.textContent('.login-card')), 'admin page: own sign-in, separate from the app');
    await adm.evaluate(() => localStorage.setItem('kasa-admin-auth', localStorage.getItem('pocket-ledger-auth')));
    await adm.reload();
    await adm.waitForSelector('.admin-top');
    await adm.waitForSelector('#premium-admin');
    ok(!(await adm.isVisible('.admin-open-page')), 'admin page: shows Admin without the in-app link');
    await adm.click('.admin-top button:has-text("Sign out")');
    await adm.waitForSelector('.login-card');
    ok(await adm.evaluate(() => !!localStorage.getItem('pocket-ledger-auth')), 'admin page: signing out keeps the app signed in');
    ok(admErrs.length === 0, `admin page: no console errors ${admErrs.join(' | ')}`);
    await c2.close();

    const c3 = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-GB' });
    await mockSupabase(c3, { meta: { onboarded: true }, mfa: { verified: false } });
    await c3.addInitScript(() => localStorage.setItem('kasa-admin-auth', localStorage.getItem('pocket-ledger-auth')));
    const a3 = await c3.newPage();
    await a3.goto(BASE + 'admin/');
    await a3.waitForSelector('#admin-mfa');
    ok(!(await a3.isVisible('button:has-text("Turn off")')), 'admin page: asks for the code instead of showing set-up');
    await a3.fill('#admin-mfa .code-input', '123456');
    await a3.click('#admin-mfa button:has-text("Continue")');
    await a3.waitForSelector('.admin-stats');
    ok(true, 'admin page: opens after the two-factor code');
    await c3.close();
  });

  await test('plans: Plus and Pro, yearly, themes, announcements', async () => {
    const ctx = await newCtx();
    const db = withPlans(sampleDb(), { trial_days: 7, disabled_features: ['tax'], announcement: { id: 1, text: 'New: colour themes are here!', text_pl: null, tone: 'new', link: null } });
    db.profiles[0].is_admin = false;
    db.app_settings[0].paywall_enabled = true;
    const mk = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    await ctx.route('https://checkout.stripe.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Stripe checkout</h1>' }));
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForSelector('.announcement');
    ok(/colour themes are here/.test(await page.textContent('.announcement')), 'announcement: shown at the top of the app');
    await page.click('.announcement button[aria-label="Dismiss"]');
    await page.waitForSelector('.announcement', { state: 'detached' });
    await page.reload();
    await page.waitForSelector('.premium-teaser');
    ok(!(await page.isVisible('.announcement')), 'announcement: stays dismissed');
    ok(/Plus/.test(await page.textContent('.premium-teaser')) && /£2\.99\/month/.test(await page.textContent('.premium-teaser')), 'plans: forecast teaser names the plan it needs');

    await page.click('.premium-chip');
    await page.waitForSelector('.plan-options');
    ok((await page.$$('.plan-option')).length === 2, 'upgrade: Plus and Pro side by side');
    ok(/Everything in Plus/.test(await page.textContent('.plan-option.pro')), 'upgrade: Pro includes everything in Plus');
    ok(/save 17%/.test(await page.textContent('.interval-toggle')), 'upgrade: yearly saving shown');
    await page.click('.interval-toggle button:has-text("Yearly")');
    ok(/£29\.99\/year/.test(await page.textContent('.plan-option.plus')) && /£59\.99\/year/.test(await page.textContent('.plan-option.pro')), 'upgrade: yearly prices');
    await page.click('.plan-option.pro');
    ok(/Free for 7 days, then £59\.99\/year/.test(await page.textContent('.upgrade')), 'upgrade: free trial explained');
    await page.check('.upgrade .check-row input');
    await Promise.all([page.waitForURL(/checkout\.stripe\.com/), page.click('.upgrade .btn.primary.wide')]);
    const c = mk.billing.calls.at(-1);
    ok(c.action === 'checkout' && c.plan === 'pro' && c.interval === 'year', 'upgrade: asks for Pro, yearly');

    await page.goto('about:blank');
    await page.goto(BASE + '#goals');
    await page.waitForSelector('.savings-tabs');
    ok(!(await page.isVisible('.savings-tabs button:has-text("Tax")')), 'feature switch: Tax hidden for everyone');
    ok(/Pro/.test(await page.textContent('.savings-tabs button:has-text("Debt") .lock-badge')), 'plans: Debt shows a Pro lock');

    Object.assign(mk.db.profiles[0], { premium_source: 'stripe', premium_tier: 'plus', premium_interval: 'month', stripe_status: 'active', stripe_customer_id: 'cus_1', premium_until: new Date(Date.now() + 20 * 864e5).toISOString() });
    await page.goto('about:blank');
    await page.goto(BASE);
    await page.waitForSelector('.hero-tiles');
    await page.waitForTimeout(600);
    ok(!(await page.isVisible('.premium-teaser:has-text("Cash-flow forecast")')), 'Plus: forecast unlocked');
    ok(/Go Pro/.test(await page.textContent('.premium-chip')), 'Plus: top bar offers Pro');
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.waitForSelector('.premium-card');
    ok(/Plus, monthly – renews/.test(await page.textContent('.premium-card')), 'Plus: settings shows plan and billing');
    await page.click('.accent-swatch[aria-label="Ocean"]');
    await page.waitForSelector('.plan-option.pro.on');
    ok((await page.$$('.plan-option')).length === 1 && !(await page.getAttribute('html', 'data-accent')), 'Plus: colour themes need Pro, only Pro offered');
    await page.click('.upgrade button:has-text("Not now")');

    mk.db.profiles[0].premium_tier = 'pro';
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.waitForSelector('.accent-swatch');
    await page.waitForTimeout(400);
    await page.click('.accent-swatch[aria-label="Ocean"]');
    ok((await page.getAttribute('html', 'data-accent')) === 'ocean', 'Pro: colour theme applied');
    await page.reload();
    await page.waitForSelector('.accent-swatch');
    ok((await page.getAttribute('html', 'data-accent')) === 'ocean', 'Pro: colour theme kept');
    ok(!(await page.isVisible('.premium-chip')), 'Pro: nothing left to upgrade to');
    ok(errs.filter((e) => !/localStorage/.test(e)).length === 0, `plans: no console errors ${errs.join(' | ')}`);
    await ctx.close();

    const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-GB' });
    const db2 = withPlans(sampleDb());
    db2.app_settings[0].paywall_enabled = true;
    db2.profiles.push(
      { id: 'p2', email: 'sam@example.com', display_name: 'Sam', approved: true, rejected: false, is_admin: false, must_set_password: false, requested_via_app: true, created_at: new Date(Date.now() - 3 * 864e5).toISOString(), approved_at: null, terms_version: '2026-12-04',
        premium_source: 'stripe', premium_tier: 'pro', premium_interval: 'year', stripe_status: 'active', premium_until: new Date(Date.now() + 200 * 864e5).toISOString() },
      { id: 'p3', email: 'ola@example.com', display_name: 'Ola', approved: true, rejected: false, is_admin: false, must_set_password: false, requested_via_app: true, created_at: new Date(Date.now() - 10 * 864e5).toISOString(), approved_at: null, terms_version: '2026-12-04',
        premium_source: 'stripe', premium_tier: 'plus', premium_interval: 'month', stripe_status: 'active', premium_until: new Date(Date.now() + 20 * 864e5).toISOString() },
    );
    const m2 = await mockSupabase(c2, { db: db2, meta: { onboarded: true }, mfa: { verified: true } });
    const p2 = await c2.newPage();
    const errs2 = errorsOf(p2);
    p2.on('dialog', (dlg) => void dlg.accept());
    await p2.goto(BASE + '#admin');
    await p2.waitForSelector('#admin-revenue');
    const rev = await p2.textContent('#admin-revenue');
    ok(/£7\.99/.test(rev) && /Paying2/.test(rev.replace(/\s/g, '')), 'revenue: £2.99 + £59.99/12 a month from 2 subscribers');
    ok(await p2.isVisible('#admin-trend .signup-bar'), 'sign-ups: weekly chart');
    ok(/Pro/.test(await p2.textContent('.admin-open:has-text("Sam") .premium-pill')), 'accounts: plan shown on each account');
    await p2.click('#premium-admin .tier-row:has-text("Debt payoff planner") button:has-text("Free")');
    await p2.fill('#premium-admin input[placeholder="none"]', '14');
    await p2.click('#premium-admin button:has-text("Save premium settings")');
    await p2.waitForFunction(() => document.querySelector('#premium-admin button.btn.primary.wide')?.disabled);
    const cfg = m2.rpcCalls.find((r) => r.fn === 'admin_update_premium').args.cfg;
    ok(!('debt' in cfg.feature_tiers) && cfg.feature_tiers.invoices === 'pro' && cfg.trial_days === 14 && cfg.plans.pro.monthly_price === 'price_pro_m', 'plans: saved feature plans, trial and prices');
    await p2.click('#admin-features button[aria-label="IOUs"]');
    await p2.waitForFunction(() => document.querySelector('#admin-features button[aria-label="IOUs"]')?.getAttribute('aria-checked') === 'false');
    ok(m2.db.app_settings[0].disabled_features.includes('ious'), 'feature switch: IOUs switched off');
    await p2.fill('#admin-announcement textarea', 'Maintenance tonight 10pm');
    await p2.click('#admin-announcement button[role=radio]:has-text("Warning")');
    await p2.click('#admin-announcement button:has-text("Post")');
    await p2.waitForSelector('#admin-announcement .pill.ok');
    ok(m2.db.app_settings[0].announcement?.tone === 'warn', 'announcement: posted as a warning');
    await p2.check('.admin-pick[aria-label="Tick ola@example.com"]');
    await p2.click('.bulk-bar button:has-text("Give Pro for a month")');
    await p2.waitForSelector('.bulk-bar', { state: 'detached' });
    ok(m2.rpcCalls.some((r) => r.fn === 'admin_set_premium' && r.args.target === 'p3' && r.args.tier === 'pro'), 'accounts: bulk give Pro');
    m2.db.app_settings[0].open_signups = false;
    m2.db.profiles.push({ id: 'p4', email: 'wait@example.com', display_name: 'Wait', approved: false, rejected: false, is_admin: false, must_set_password: false, requested_via_app: true, created_at: new Date().toISOString(), approved_at: null, terms_version: '2026-12-04' });
    await p2.reload();
    await p2.click('#admin-signups button[role=switch]');
    await p2.waitForSelector('#admin-signups button[aria-checked=true]');
    ok(m2.db.app_settings[0].open_signups === true && m2.db.profiles.find((p) => p.id === 'p4').approved, 'sign-ups: opened, waiting account approved');
    await p2.click('.admin-open:has-text("Sam")');
    await p2.waitForSelector('#admin-stripe .admin-invoices li');
    ok(/£59\.99\/year/.test(await p2.textContent('#admin-stripe')), 'stripe: subscription and price shown');
    await p2.click('#admin-stripe button:has-text("Refund")');
    await p2.waitForFunction(() => document.body.textContent.includes('Refunded'));
    ok(m2.adminBilling.calls.some((c) => c.action === 'refund' && c.invoice === 'in_1' && c.target === 'p2'), 'stripe: refund sent for that invoice');
    await p2.click('#admin-stripe button:has-text("Cancel at period end")');
    await p2.waitForSelector('#admin-stripe button:has-text("Undo cancel")');
    ok(m2.adminBilling.calls.some((c) => c.action === 'cancel' && !c.now), 'stripe: cancel at period end');
    ok(errs2.length === 0, `admin plans: no console errors ${errs2.join(' | ')}`);
    await c2.close();
  });

  await test('payslip checker', async () => {
    const ctx = await newCtx();
    await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#income');
    await page.click('.income-tabs button:has-text("Payslip")');
    await page.fill('input[aria-label="Gross pay per payslip"]', '2500');
    await page.waitForSelector('#payslip-result');
    const res = await page.textContent('#payslip-result');
    ok(res.includes('£290.50') && res.includes('£116.20') && res.includes('£2,093.30'), `payslip: tax, NI and take-home for £30k (${res.slice(0, 160)})`);
    ok(await page.isVisible('#payslip-ok'), 'payslip: standard code looks fine');
    await page.fill('label:has-text("Tax code") input', '1257L M1');
    await page.waitForSelector('[data-warning="emergency"]');
    ok(true, 'payslip: emergency code flagged');
    await page.fill('label:has-text("Tax code") input', '1257L');
    await page.fill('input[aria-label="Tax on your payslip"]', '420');
    await page.waitForSelector('[data-warning="overpaying"]');
    ok((await page.textContent('[data-warning="overpaying"]')).includes('£129.50'), 'payslip: overpaid tax shown');
    await page.reload();
    await page.click('.income-tabs button:has-text("Payslip")');
    ok((await page.inputValue('input[aria-label="Gross pay per payslip"]')) === '2500', 'payslip: remembered on this device');
    ok(errs.length === 0, `payslip: no console errors (${errs.join('; ')})`);
    await ctx.close();
  });

  await test('variable income', async () => {
    const ctx = await newCtx();
    const mk = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#settings');
    await page.click('#settings-pay .sgroup-head');
    await page.click('#variable-income button[role=switch]');
    await page.waitForSelector('#variable-income button[aria-checked=true]');
    ok((await page.textContent('#variable-income')).includes('£1,150.00'), 'variable income: cautious figure shown in settings');
    ok(mk.authPuts.some((p) => p?.variable_income?.enabled === true), 'variable income: saved to the account');
    await page.goto(BASE);
    await page.waitForSelector('.hero-tiles');
    await page.click('.hero-tile:has-text("Safe today")');
    await page.waitForSelector('#variable-income-line');
    ok((await page.textContent('#variable-income-line')).includes('cautious £1,150.00'), 'variable income: safe to spend explains the plan');
    ok(errs.length === 0, `variable income: no console errors (${errs.join('; ')})`);
    await ctx.close();
  });

  await test('year story', async () => {
    const ctx = await newCtx({ acceptDownloads: true });
    // Last December, so the clock never runs past the mock session; with two months of that year logged.
    const y = new Date().getFullYear() - 1;
    const db = sampleDb();
    for (const mo of ['10', '11']) {
      db.expenses.push({ id: 'ys-e' + mo, amount: 42.5, category_id: 'c1', date: `${y}-${mo}-12`, note: 'Tesco', created_at: 'x' });
      db.income.push({ id: 'ys-i' + mo, amount: 1800, source_id: 's0', date: `${y}-${mo}-28`, note: null, created_at: 'x' });
    }
    const { authPuts } = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.clock.setFixedTime(new Date(y, 11, 10, 12));
    await page.goto(BASE);
    await page.waitForSelector('#year-story-card');
    const year = String(y);
    ok((await page.textContent('#year-story-card')).includes(`Your ${year} in Kasa`), 'year story: offered on Home in December');
    await page.click('#year-story-card');
    await page.waitForSelector('#year-story [data-slide=intro]');
    ok(/\d+ purchases/.test(await page.textContent('#year-story')), 'year story: opens on the purchase count');
    await page.click('#year-story-next');
    await page.waitForSelector('#year-story [data-slide=kept]');
    for (let n = 0; n < 8 && (await page.$('#year-story-next')); n++) await page.click('#year-story-next');
    await page.waitForSelector('#year-story [data-slide=end]');
    const canFiles = await page.evaluate(() => !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }));
    if (!canFiles) {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#year-story-share')]);
      ok(dl.suggestedFilename() === `kasa-${year}.png`, 'year story: share image saved');
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('#year-story', { state: 'detached' });
    ok(authPuts.some((p) => p?.year_story_seen === year), 'year story: remembered as seen');
    ok(!(await page.$('#year-story-card')), 'year story: card gone after watching');
    ok(errs.length === 0, `year story: no console errors (${errs.join('; ')})`);
    await ctx.close();
  });

  await test('newsletter unsubscribe', async () => {
    const ctx = await newCtx();
    const { db } = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    const token = '0b3f6c1e-8d2a-4f5b-9c7e-1a2b3c4d5e6f';
    await page.goto(BASE + '#unsubscribe=' + token);
    await page.waitForSelector('#unsubscribe:has-text("unsubscribed")');
    ok((db.unsubscribed ?? []).includes(token), 'newsletter: the link unsubscribes with its token');
    await page.click('#unsubscribe .btn');
    await page.waitForSelector('.fab');
    ok(!page.url().includes('unsubscribe'), 'newsletter: then opens the app');
    ok(errs.length === 0, 'newsletter: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('toolkit', async () => {
    const ctx = await newCtx();
    await ctx.route('https://api.nbp.pl/**', (route) => {
      const url = route.request().url();
      const parts = url.split('?')[0].split('/').filter(Boolean);
      const [from, to] = parts.slice(-2);
      const rates = [];
      for (let t = new Date(from + 'T12:00:00Z'); t <= new Date(to + 'T12:00:00Z'); t = new Date(+t + 864e5)) rates.push({ effectiveDate: t.toISOString().slice(0, 10), mid: 5 });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ rates: rates.length ? rates : [{ effectiveDate: to, mid: 5 }] }) });
    });
    const db = sampleDb();
    db.bills.push({ id: 'b-ct', name: 'Council tax', amount: 150, frequency: 'monthly', next_due: d(5), category_id: null, note: null });
    const { authPuts, db: live } = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#goals');
    await page.reload();
    await page.click('#tab-tools');
    await page.waitForSelector('#tool-tax_refunds');
    ok((await page.locator('.tool-card').count()) === 8, 'toolkit: eight tools listed');

    await page.click('#tool-tax_refunds');
    await page.click('[data-q="uniform"] input');
    await page.click('[data-q="marriage"] input');
    await page.waitForSelector('#refunds-found li[data-refund="marriage"]');
    const total = await page.textContent('#refunds-found .refund-total');
    ok(total.includes('£264') && total.includes('£1,320'), 'tax refunds: yearly total and 4 back years ' + total);
    ok(authPuts.some((p) => p?.tax_refunds?.marriage === true), 'tax refunds: answers saved to the account');
    await page.click('.tool-back');

    await page.click('#tool-bill_check');
    ok((await page.locator('#bill-tips li[data-tip="insurance"]').count()) === 1, 'bill check: spots the insurance bill');
    ok((await page.locator('li[data-tip="council_single"]').count()) === 0, 'bill check: no single-person tip until asked');
    await page.click('.check-row:has-text("only adult") input');
    await page.waitForSelector('li[data-tip="council_single"]');
    ok((await page.textContent('li[data-tip="council_single"]')).includes('£450'), 'bill check: 25% of £1,800 a year');
    await page.click('.tool-back');

    await page.click('#tool-money_home');
    await page.fill('label:has-text("You paid") input', '200');
    await page.fill('label:has-text("Arrived") input', '980');
    await page.click('#add-transfer');
    await page.waitForSelector('#transfer-summary');
    ok((await page.textContent('#transfer-summary')).includes('£4.00'), 'money home: £4 lost against the NBP rate');
    ok((await page.textContent('[data-transfer]')).includes('cost £4.00'), 'money home: cost per transfer');
    ok(authPuts.some((p) => Array.isArray(p?.transfers) && p.transfers.length === 1), 'money home: saved to the account');
    await page.click('.tool-back');

    await page.click('#tool-credit_history');
    await page.click('[data-step="electoral"] input');
    await page.waitForSelector('#credit-progress h3:has-text("1 of 11")');
    ok(authPuts.some((p) => typeof p?.credit_history?.electoral === 'string'), 'credit history: ticked step saved with its date');
    await page.click('.tool-back');

    await page.click('#tool-documents');
    await page.click('#edit-documents');
    await page.fill('label:has-text("Polish ID card expiry") input', d(40));
    await page.click('.sheet .btn.primary');
    await page.waitForSelector('li[data-doc="pl-id"]');
    ok((await page.textContent('li[data-doc="pl-id"]')).includes('consulate'), 'documents: Polish ID card due soon, with what to do');
    ok(authPuts.some((p) => p?.uk_dates?.plId === d(40)), 'documents: saved with the UK dates');
    await page.click('.tool-back');

    await page.click('#tool-pensions');
    await page.fill('label:has-text("Pension name") input', 'Nest');
    await page.fill('label:has-text("Value now") input', '4200');
    await page.fill('label:has-text("Paid in a month") input', '160');
    await page.click('#add-pot');
    await page.waitForSelector('#pension-pots .refund-total');
    ok((await page.textContent('#pension-pots .refund-total')).includes('£1,920'), 'pensions: yearly contributions');
    await page.fill('label:has-text("Qualifying UK NI years") input', '14');
    await page.locator('label:has-text("Qualifying UK NI years") input').blur();
    await page.waitForSelector('#state-pension .refund-total');
    ok((await page.textContent('#state-pension .refund-total')).includes('£96.52'), 'pensions: State Pension estimate from 14 years');
    await page.click('.tool-back');

    await page.click('#tool-emergency_fund');
    await page.selectOption('label:has-text("Months to cover") select', '3');
    await page.fill('label:has-text("Essential costs a month") input', '1000');
    await page.locator('label:has-text("Essential costs a month") input').blur();
    await page.waitForSelector('#emergency-target .refund-total:has-text("£3,000")');
    await page.click('#make-emergency-goal');
    await page.waitForSelector('#emergency-goal .progress');
    ok(live.savings_goals.some((g) => g.name === 'Emergency fund' && g.target_amount === 3000), 'emergency fund: goal created with the target');
    await page.click('.tool-back');

    await page.click('#tool-rent');
    await page.fill('label:has-text("Rent a month") input', '1000');
    await page.locator('label:has-text("Rent a month") input').blur();
    await page.fill('label:has-text("Deposit (£)") input', '1300');
    await page.locator('label:has-text("Deposit (£)") input').blur();
    await page.waitForSelector('#deposit-cap.warn-box');
    ok((await page.textContent('#deposit-cap')).includes('£146.15'), 'rent: deposit over the 5-week cap');
    await page.fill('label:has-text("Deposit paid on") input', d(-40));
    await page.waitForSelector('#deposit-check .warn-box:has-text("deadline was")');
    await page.selectOption('label:has-text("Protected with") select', 'mydeposits');
    await page.waitForSelector('#deposit-check .ok-text');
    ok(authPuts.some((p) => p?.rent?.protectedIn === 'mydeposits' && p.rent.deposit === 1300), 'rent: saved to the account');
    ok(errs.length === 0, 'toolkit: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('invoices', async () => {
    const ctx = await newCtx({ acceptDownloads: true });
    const mk = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#income');
    await page.click('.income-tabs button:has-text("Invoices")');
    await page.click('button:has-text("New invoice")');
    await page.waitForSelector('.sheet:has-text("Your invoice details")');
    await page.fill('.sheet label:has-text("Your name or business name") input', 'Łucja Wójcik Design');
    await page.fill('.sheet label:has-text("How to pay you") textarea', 'Sort code 00-00-00, account 12345678');
    await page.click('.sheet button:has-text("Save")');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(mk.session.user.user_metadata.invoice_profile?.name === 'Łucja Wójcik Design', 'invoices: your details saved');
    await page.click('button:has-text("New invoice")');
    await page.waitForSelector('.invoice-form');
    ok((await page.inputValue('.invoice-form label:has-text("Invoice no.") input')) === 'INV-001', 'invoices: numbered automatically');
    await page.fill('.invoice-form label:has-text("Client") input >> nth=0', 'Żabka Studio Ltd');
    await page.fill('.invoice-item .desc', 'Logo design – zażółć gęślą jaźń');
    await page.fill('.invoice-item .qty', '2');
    await page.fill('.invoice-item .unit', '250');
    await page.click('.invoice-form label:has-text("Client email") input');
    ok(/£500\.00/.test(await page.textContent('.invoice-total')), 'invoices: total worked out');
    await page.click('.invoice-form button:has-text("Mark as sent")');
    await page.waitForSelector('.invoice-row');
    ok(mk.db.invoices.length === 1 && mk.db.invoices[0].status === 'sent', 'invoices: saved as sent');
    await page.click('.invoice-row');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.invoice-form button:has-text("Download PDF")')]);
    const bytes = require('fs').readFileSync(await dl.path());
    ok(bytes.slice(0, 5).toString() === '%PDF-' && bytes.length > 5000, `invoices: PDF downloaded (${bytes.length} bytes, with Polish characters)`);
    ok(/INV-001/.test(dl.suggestedFilename()), `invoices: PDF named after the invoice (${dl.suggestedFilename()})`);
    await page.click('.invoice-form button:has-text("Mark paid")');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(mk.db.income.some((i) => i.amount === 500 && /INV-001/.test(i.note)), 'invoices: marking paid logs the income');
    ok(mk.db.invoices[0].status === 'paid' && !!mk.db.invoices[0].income_id, 'invoices: marked paid and linked to the income');
    ok(errs.length === 0, `invoices: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('onboarding', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    db.expenses = [];
    db.income = [];
    db.bills = [];
    const m = await mockSupabase(ctx, { db });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE);
    await page.waitForSelector('.onboarding');
    await page.click('button:has-text("Let\'s go")');
    await page.selectOption('select[aria-label="Payday"]', '25');
    await page.fill('input[aria-label="Take-home pay"]', '2000');
    await page.click('.onboarding button:has-text("Next")');
    await page.waitForSelector('text=Regular bills');
    await page.fill('input[aria-label="Rent or mortgage amount"]', '900');
    await page.fill('input[aria-label="Phone amount"]', '15');
    await page.click('.onboarding button:has-text("Next")');
    await page.waitForSelector('text=How much would you like to keep');
    await page.click('.keep-options button:has-text("15%")');
    ok((await page.textContent('.onboarding')).includes('£300.00'), 'onboarding: shows the monthly amount kept');
    await page.click('.onboarding button:has-text("Next")');
    await page.click('button:has-text("Start using Kasa Finance")');
    await page.waitForSelector('.onboarding', { state: 'detached' });
    const meta = m.session.user.user_metadata;
    ok(meta.payday?.items?.[0]?.day === 25 && meta.payday.items[0].amount === 2000 && meta.payday.items[0].auto === true, 'onboarding: payday saved (auto-log on)');
    ok(m.db.bills.length === 2 && meta.auto_bills?.length === 2, 'onboarding: two bills added, both automatic');
    ok(meta.targets?.keepPct === 15 && meta.onboarded === true, 'onboarding: keep % saved and finished');
    ok(errs.length === 0, `onboarding: no console errors ${errs.join(' | ')}`);
    await ctx.close();
  });

  await test('add to home screen link', async () => {
    const iphone = await newCtx();
    await iphone.addInitScript(() => { localStorage.setItem('storage-notice-ok', '1'); localStorage.setItem('seen-site', '1'); });
    const p = await iphone.newPage();
    await p.goto(BASE + '#install');
    await p.waitForSelector('.install-steps');
    const t = await p.textContent('.install');
    ok(/Add to Home Screen/.test(t) && /Share/.test(t), 'install (iPhone Safari): Share → Add to Home Screen steps');
    await p.click('button:has-text("Continue in the browser")');
    await p.waitForSelector('input[type=email]');
    ok(await p.isVisible('.install-link'), 'install: link back to it from the sign-in page');
    await iphone.close();
    const insta = await browser.newContext({ ...phone, userAgent: phone.userAgent + ' Instagram 300.0' });
    const p2 = await insta.newPage();
    await p2.goto(BASE + '#install');
    await p2.waitForSelector('.install-steps');
    ok(/Open in Safari/.test(await p2.textContent('.install')), 'install (Instagram browser): tells you to open Safari');
    await insta.close();
  });

  await test('encryption', async () => {
    const ctx = await newCtx();
    const { db, authPuts } = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    const pass = 'purple elephant orbit';
    await page.goto(BASE + '#settings');
    await page.click('#settings-security .sgroup-head');
    await page.click('button:has-text("Set up encryption")');
    await page.fill('#encryption input[type=password] >> nth=0', pass);
    await page.fill('#encryption input[type=password] >> nth=1', pass);
    ok(await page.isDisabled('button:has-text("Turn on encryption")'), 'encryption: needs the "can’t be recovered" box ticked');
    await page.check('#encryption input[type=checkbox]');
    await page.click('button:has-text("Turn on encryption")');
    await page.waitForSelector('text=Encryption on', { timeout: 20000 });
    const stored = JSON.stringify([db.expenses, db.income, db.bills, db.savings_goals]);
    ok(db.expenses.every((e) => e.amount === 0.01 && e.note === null && /^v1\./.test(e.enc)), 'encryption: spending stored as placeholders + sealed data');
    ok(!/Tesco|Car insurance|Car fund|Dividend|42\.18|1240/.test(stored), 'encryption: no amounts, names or notes left in the database');
    ok(authPuts.some((p) => p.e2e && p.e2e.v === 1 && !JSON.stringify(p.e2e).includes(pass)), 'encryption: only a salt and check value saved to the account');

    await page.goto(BASE + '#bills');
    await page.reload();
    await page.waitForSelector('text=Car insurance');
    ok(await page.isVisible('text=£84.30'), 'encryption: still readable here after a reload (key kept on this device)');

    await page.goto(BASE + '#settings');
    await page.reload();
    await page.click('#settings-security .sgroup-head');
    await page.click('button:has-text("Lock on this device")');
    await page.waitForSelector('text=Unlock your data');
    ok(!(await page.isVisible('.tabbar')), 'encryption: locked device shows nothing until unlocked');
    await page.fill('input[type=password]', 'wrong passphrase here');
    await page.click('button[type=submit]');
    await page.waitForSelector('text=That passphrase isn’t right');
    ok(true, 'encryption: wrong passphrase refused');
    await page.fill('input[type=password]', pass);
    await page.click('button[type=submit]');
    await page.waitForSelector('.tabbar');
    await page.goto(BASE + '#bills');
    await page.reload();
    await page.waitForSelector('text=Car insurance');
    ok(true, 'encryption: right passphrase unlocks');

    await page.goto(BASE + '#settings');
    await page.reload();
    await page.click('#settings-security .sgroup-head');
    await page.click('#encryption button:has-text("Turn off")');
    await page.click('button:has-text("Turn off encryption")');
    await page.waitForSelector('text=Encryption off', { timeout: 20000 });
    ok(db.bills[0].name === 'Car insurance' && db.bills[0].amount === 84.3 && !db.bills[0].enc, 'encryption: turning off restores plain data');
    ok(db.expenses.every((e) => !e.enc) && db.expenses.some((e) => e.note === 'Tesco'), 'encryption: every entry decrypted');
    ok(authPuts.at(-1).e2e === null, 'encryption: account setting removed');
    ok(errs.length === 0, 'encryption: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('tags', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    db.expenses[0].note = 'Tesco #holiday';
    db.expenses[1].note = 'Lunch #holiday #work';
    const { db: live } = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#spending');
    await page.reload();
    await page.waitForSelector('.tag-strip');
    const strip = await page.textContent('.tag-strip');
    ok(/#holiday/.test(strip) && /£50\.68/.test(strip) && /#work/.test(strip), 'tags: chips with totals for the month');
    await page.click('.tag-chip:has-text("#holiday")');
    await page.waitForFunction(() => document.querySelectorAll('.day-group li').length === 2);
    ok((await page.textContent('.total-pill')).includes('£50.68'), 'tags: tapping a tag filters the list and totals it');
    ok(await page.isVisible('.row-title:text-is("Tesco")') && await page.isVisible('.tag-mini:has-text("#holiday")'), 'tags: shown as chips, not in the title');
    await page.click('.tag-chip:has-text("#holiday")');
    await page.waitForFunction(() => document.querySelectorAll('.day-group li').length > 2);
    await page.click('.fab');
    await page.waitForSelector('.sheet');
    await page.fill('.amount-field input', '12');
    await page.fill('input[aria-label="Note"]', 'Sun cream');
    await page.click('.sheet .tag-chip:has-text("#holiday")');
    ok((await page.inputValue('input[aria-label="Note"]')) === 'Sun cream #holiday', 'tags: quick-add chip adds the tag to the note');
    await page.click('.sheet .tile >> nth=0');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(live.expenses.some((e) => e.note === 'Sun cream #holiday' && e.amount === 12), 'tags: saved with the entry');
    ok(errs.length === 0, 'tags: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('złoty entries', async () => {
    const ctx = await newCtx();
    let nbpUp = true;
    const nbpCalls = [];
    await ctx.route('https://api.nbp.pl/**', (route) => {
      nbpCalls.push(route.request().url());
      if (!nbpUp) return route.abort();
      const day = route.request().url().split('/').filter(Boolean).slice(-1)[0].split('?')[0];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ rates: [{ effectiveDate: day, mid: 5 }] }) });
    });
    const { db: live } = await mockSupabase(ctx, { meta: { onboarded: true, pln_entries: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#spending');
    await page.reload();
    await page.click('.fab');
    await page.waitForSelector('.sheet');
    await page.click('.cur-toggle');
    await page.fill('.amount-field input', '125,50');
    await page.waitForSelector('.fx-line:has-text("NBP")');
    ok((await page.textContent('.fx-line')).includes('£25.10'), 'złoty: shows the pound amount at the NBP rate');
    await page.fill('input[aria-label="Note"]', 'Biedronka');
    await page.click('.sheet .tile >> nth=0');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(live.expenses.some((e) => e.amount === 25.1 && e.note === 'Biedronka [125.50 zł @ 5]'), 'złoty: saved in pounds with the złoty amount kept');
    await page.waitForSelector('.pln-summary');
    ok(await page.isVisible('.row-title:text-is("Biedronka")') && /125[.,]50/.test(await page.textContent('.pln-mini')), 'złoty: the row shows the złoty amount, not the marker');
    ok(/W złotych|In złoty/.test(await page.textContent('.pln-summary')), 'złoty: month summary in złoty');
    ok(nbpCalls.every((u) => u.startsWith('https://api.nbp.pl/api/exchangerates/rates/a/gbp/')), 'złoty: only asks the NBP for a rate on a date');
    nbpUp = false;
    await page.click('.fab');
    await page.waitForSelector('.sheet');
    await page.click('.cur-toggle');
    await page.fill('input[type="date"]', d(-40));
    await page.waitForSelector('.fx-manual');
    await page.fill('.fx-manual input', '4');
    await page.fill('.amount-field input', '40');
    ok((await page.textContent('.fx-manual')).includes('£10.00'), 'złoty: offline, you can type the rate yourself');
    await page.keyboard.press('Escape');
    ok(errs.filter((e) => !/api\.nbp\.pl|Failed to load resource/.test(e)).length === 0, 'złoty: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('Polish bank import', async () => {
    const ctx = await newCtx();
    await ctx.route('https://api.nbp.pl/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ rates: [{ effectiveDate: d(-20), mid: 5 }, { effectiveDate: d(-3), mid: 4 }] }) }),
    );
    const { db: live } = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#spending');
    await page.reload();
    await page.click('button[title*="Import"]');
    await page.waitForSelector('.sheet');
    const csv = `"Data operacji","Data waluty","Typ transakcji","Kwota","Waluta","Saldo po transakcji","Opis transakcji","",""\n` +
      `"${d(-2)}","${d(-2)}","Płatność kartą","-100.00","PLN","+900.00","Tytuł: 0001","Lokalizacja: Adres: BIEDRONKA 99 Miasto: WARSZAWA Kraj: POLSKA",""\n` +
      `"${d(-10)}","${d(-10)}","Płatność kartą","-50.00","PLN","+1000.00","Tytuł: 0002","Lokalizacja: Adres: ORLEN STACJA 7 Miasto: GDANSK Kraj: POLSKA",""\n`;
    await page.setInputFiles('input[type="file"]', { name: 'historia.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
    await page.waitForSelector('.imp-row');
    const summary = await page.textContent('.import-summary');
    ok(/PKO BP/.test(summary), 'Polish import: recognises PKO BP');
    const list = await page.textContent('.sheet');
    ok(/Biedronka 99/.test(list) && /£25\.00/.test(list) && /£10\.00/.test(list), 'Polish import: payee names, converted at each day\'s NBP rate');
    ok(/100[,.]00/.test(list), 'Polish import: złoty amount shown too');
    await page.click('.sheet button.btn.primary.wide');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(live.expenses.some((e) => e.amount === 25 && e.note === 'Biedronka 99 [100.00 zł @ 4]') && live.expenses.some((e) => e.amount === 10 && /\[50\.00 zł @ 5\]$/.test(e.note)), 'Polish import: saved in pounds with the złoty amount kept');
    ok(errs.length === 0, 'Polish import: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('IOUs', async () => {
    const ctx = await newCtx();
    const { db } = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#income');
    await page.reload();
    await page.click('.income-tabs button:has-text("IOUs")');
    await page.waitForSelector('.iou-totals');
    await page.click('button:has-text("Add an IOU")');
    await page.fill('.sheet input[list=iou-people]', 'Sam, Ola');
    await page.check('.sheet input[type=checkbox]');
    await page.fill('.sheet label:has-text("Bill total") input', '90');
    await page.fill('.sheet label:has-text("People, including you") input', '3');
    ok(await page.isVisible('.sheet >> text=Each share: £30.00'), 'IOUs: split shows each share');
    await page.click('.sheet button[type=submit]');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(db.ious.length === 2 && db.ious.every((i) => i.amount === 30 && i.direction === 'owed_to_me' && /£90/.test(i.note)), 'IOUs: one IOU per person');
    await page.click('button:has-text("Add an IOU")');
    await page.click('.sheet button:has-text("I owe them")');
    await page.fill('.sheet input[list=iou-people]', 'sam');
    await page.fill('.sheet label:has-text("Amount") input', '12.50');
    await page.fill('.sheet label:has-text("What for") input', 'Tickets');
    await page.click('.sheet button[type=submit]');
    await page.waitForSelector('.sheet', { state: 'detached' });
    const totals = await page.textContent('.iou-totals');
    ok(/Owed to you\s*£47\.50/.test(totals) && /You owe\s*£0\.00/.test(totals), 'IOUs: balances net off per person (Sam £17.50 + Ola £30)');
    await page.click('.iou-person:has-text("Sam") .row');
    await page.click('button:has-text("Settle everything with Sam")');
    await page.waitForSelector('.iou-person:has-text("Sam")', { state: 'detached' });
    ok(db.ious.filter((i) => i.settled_on).length === 2, 'IOUs: settle everything with one person');
    ok(/£30\.00/.test(await page.textContent('.iou-totals')), 'IOUs: totals update after settling');
    await page.click('button:has-text("Add an IOU")');
    await page.waitForSelector('.sheet');
    await page.waitForFunction(() => document.getAnimations().every((an) => an.playState !== 'running'));
    const a11y = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`);
    ok(a11y.length === 0, 'IOUs: screen and sheet pass accessibility checks ' + a11y.join(' | '));
    ok(errs.length === 0, 'IOUs: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('UK dates', async () => {
    const ctx = await newCtx();
    const { authPuts } = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#bills');
    await page.reload();
    await page.waitForSelector('.uk-dates');
    await page.click('.uk-dates button:has-text("Set up")');
    await page.waitForSelector('.sheet');
    await page.check('.sheet label:has-text("I do Self Assessment") input');
    await page.fill('.sheet label:has-text("MOT due") input', d(10));
    await page.fill('.sheet label:has-text("Passport expiry") input', d(400));
    await page.waitForFunction(() => document.getAnimations().every((an) => an.playState !== 'running'));
    const a11y = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`);
    ok(a11y.length === 0, 'UK dates: setup sheet passes accessibility checks ' + a11y.join(' | '));
    await page.click('.sheet button:has-text("Save")');
    await page.waitForSelector('.sheet', { state: 'detached' });
    const saved = authPuts.find((x) => x.uk_dates)?.uk_dates;
    ok(saved && saved.selfAssessment === true && saved.mot === d(10), 'UK dates: saved to your account');
    const card = await page.textContent('.uk-dates');
    ok(/MOT due/.test(card) && /in 10 days/.test(card), 'UK dates: MOT shows with days left');
    ok(!/Passport/.test(card), 'UK dates: far-off dates stay hidden until they matter');
    await page.click('.uk-dates .row:has-text("MOT due")');
    ok((await page.getAttribute('.uk-date-detail a', 'href')).startsWith('https://www.gov.uk/'), 'UK dates: links to official guidance');
    ok(errs.length === 0, 'UK dates: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('month review', async () => {
    const ctx = await newCtx();
    const { authPuts } = await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    const third = new Date();
    third.setDate(3);
    third.setHours(12, 0, 0, 0);
    await page.clock.setFixedTime(third);
    await page.goto(BASE);
    await page.waitForSelector('.month-review-card');
    ok(/How did .+ go\?/.test(await page.textContent('.month-review-card')), 'month review: offered on Home early in the month');
    await page.click('.month-review-card');
    await page.waitForSelector('.month-review');
    const text = await page.textContent('.month-review');
    ok(/Where it went/.test(text) && /Groceries/.test(text), 'month review: shows where the money went');
    ok(await page.isVisible('.review-tip'), 'month review: gives one tip');
    await page.click('.month-review button:has-text("Done")');
    await page.waitForSelector('.month-review-card', { state: 'detached' });
    ok(authPuts.some((p) => typeof p.review_seen === 'string'), 'month review: dismissed for this month');
    await page.goto(BASE + '#months');
    await page.reload();
    await page.click('button:has-text("Month review")');
    await page.waitForSelector('.month-review');
    ok(true, 'month review: available for any month from Months');
    ok(errs.length === 0, 'month review: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('reports, accountant pack and savings challenges', async () => {
    const ctx = await newCtx({ acceptDownloads: true });
    const started = new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10);
    const mk = await mockSupabase(ctx, { db: withPlans(sampleDb()), meta: { onboarded: true, challenges: { items: [{ id: 'c1', type: 'week52', started, ticks: [1], unit: 1 }, { id: 'c2', type: 'roundup', started: '2020-01-01', moved: 0 }] } } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    page.on('dialog', (dlg) => void dlg.accept());

    await page.goto(BASE + '#months');
    await page.waitForSelector('#month-report');
    const [rep] = await Promise.all([page.waitForEvent('download'), page.click('#month-report')]);
    const head = require('fs').readFileSync(await rep.path()).subarray(0, 5).toString();
    ok(/\.pdf$/.test(rep.suggestedFilename()) && head === '%PDF-', 'month report: downloads a PDF');

    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.click('#settings-data .sgroup-head');
    await page.waitForSelector('#accountant-pack');
    const [pack] = await Promise.all([page.waitForEvent('download'), page.click('#accountant-pack button:has-text("Summary (PDF)")')]);
    ok(/accountant-pack.*\.pdf$/.test(pack.suggestedFilename()), 'accountant pack: summary PDF');
    const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#accountant-pack button:has-text("All entries (CSV)")')]);
    const body = require('fs').readFileSync(await csv.path(), 'utf8');
    ok(/Date,Type,Category or source,Amount,Note/.test(body), 'accountant pack: entries CSV');

    await page.goto('about:blank');
    await page.goto(BASE + '#goals');
    await page.click('.savings-tabs button:has-text("Goals")');
    await page.waitForSelector('#challenges .challenge[data-type="week52"]');
    ok(/£1\.00/.test(await page.textContent('.challenge[data-type="week52"] .challenge-big')) && /Week 3 of 52/.test(await page.textContent('.challenge[data-type="week52"]')), '52 weeks: progress and current week');
    await page.click('.challenge[data-type="week52"] .btn.primary');
    await page.waitForFunction(() => /£3\.00/.test(document.querySelector('.challenge[data-type="week52"] .challenge-big')?.textContent ?? ''));
    ok(mk.authPuts.some((p) => p.challenges?.[0]?.ticks?.includes(2)), '52 weeks: week ticked off and saved');
    const waiting = await page.textContent('.challenge[data-type="roundup"] .challenge-big');
    ok(/£\d+\.\d\d/.test(waiting) && waiting !== '£0.00', 'round-ups: change waiting to be saved');
    await page.click('.challenge[data-type="roundup"] button:has-text("Add to goal")');
    await page.waitForFunction(() => document.querySelector('.challenge[data-type="roundup"] .challenge-big')?.textContent === '£0.00');
    ok(mk.db.savings_goals[0].saved_amount > 1240, 'round-ups: added to the goal');
    await page.click('#challenges button:has-text("Start one")');
    await page.click('.challenge-pick:has-text("No-spend days")');
    await page.waitForSelector('.challenge[data-type="nospend"] .nospend-dots');
    ok(true, 'no-spend days: started from Goals');
    ok(errs.filter((e) => !/localStorage/.test(e)).length === 0, 'extras: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('receipt photos', async () => {
    const ctx = await newCtx();
    const db = sampleDb();
    db.expenses[0].note = 'Tesco';
    const mk = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    page.on('dialog', (dlg) => void dlg.accept());
    const png = { name: 'receipt.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP8z4APMOGVHbHSAEEsAROxCnMTAAAAAElFTkSuQmCC', 'base64') };
    await page.goto(BASE + '#spending');
    await page.reload();
    await page.click('.row-title:text-is("Tesco")');
    await page.waitForSelector('.sheet .receipt-add');
    await page.setInputFiles('.sheet .receipt-field input[type=file]', png);
    await page.waitForSelector('.sheet .receipt-thumb img');
    const saved = mk.db.expenses[0].receipt;
    ok(/^u1\/.+\.jpg$/.test(saved || '') && mk.storage.has('receipts/' + saved), 'receipts: photo shrunk to JPEG and stored in the person\'s own folder');
    ok(mk.storage.get('receipts/' + saved).body.subarray(0, 2).toString('hex') === 'ffd8', 'receipts: stored as a JPEG');
    await page.waitForFunction(() => document.querySelector('.sheet .receipt-thumb img')?.naturalWidth > 0);
    await page.click('.sheet .receipt-thumb');
    await page.waitForSelector('.receipt-viewer img');
    await page.click('.receipt-viewer');
    await page.click('.sheet .sheet-head button[aria-label="Close"], .sheet button[aria-label="Close"] >> nth=0');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(await page.isVisible('.row-title:has-text("Tesco") .receipt-mark'), 'receipts: paperclip in the list');
    await page.click('.fab');
    await page.fill('.amount-field input', '7.20');
    await page.setInputFiles('.sheet .receipt-field input[type=file]', png);
    await page.waitForSelector('.sheet .receipt-thumb img');
    await page.click('.sheet .tile >> nth=0');
    await page.waitForSelector('.sheet', { state: 'detached' });
    await page.waitForFunction(() => true);
    await new Promise((r) => setTimeout(r, 500));
    const added = mk.db.expenses.find((e) => e.amount === 7.2);
    ok(added?.receipt && mk.storage.has('receipts/' + added.receipt), 'receipts: photo saved with a new entry');
    await page.click('.row-title:text-is("Tesco")');
    await page.click('.sheet .btn.danger');
    await page.waitForSelector('.sheet', { state: 'detached' });
    await page.waitForFunction(() => true);
    await new Promise((r) => setTimeout(r, 500));
    ok(!mk.storage.has('receipts/' + saved), 'receipts: deleted with the entry');
    ok(errs.length === 0, 'receipts: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('shared household and family plan', async () => {
    const ctx = await newCtx();
    const db = withPlans(sampleDb());
    db.app_settings[0].paywall_enabled = true;
    db.app_settings[0].feature_tiers.household = 'pro';
    db.profiles[0].is_admin = false;
    Object.assign(db, {
      households: [{ id: 'h1', name: 'Flat 4', created_at: '2026-11-01' }],
      household_members: [{ user_id: 'u2', household_id: 'h1', name: 'Ben', role: 'owner', joined_at: '2026-11-01' }],
      household_invites: [{ code: 'ABCDE23456', household_id: 'h1', expires_at: new Date(Date.now() + 864e5).toISOString() }],
      household_entries: [],
    });
    const mk = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#spending');
    await page.click('.spending-tabs button:has-text("Household")');
    await page.waitForSelector('text=Join a household');
    ok((await page.inputValue('.household .field input')) === 'me', 'household: name suggested from the account');
    await page.fill('.household .field input', 'Sam');
    await page.click('button:has-text("Start")');
    await page.waitForSelector('.plan-options');
    ok(await page.isVisible('.plan-option.pro'), 'household: starting one offers Pro');
    await page.click('.upgrade button:has-text("Not now")');
    await page.fill('input[aria-label="Invite code"]', 'abcde 23456');
    await page.click('button:has-text("Join")');
    await page.waitForSelector('.member-list');
    ok(/Ben/.test(await page.textContent('.member-list')) && /Sam \(you\)/.test(await page.textContent('.member-list')), 'household: joined with a code, members listed');
    ok(mk.rpcCalls.some((r) => r.fn === 'household_join' && r.args.my_name === 'Sam'), 'household: name sent with the join');
    await page.click('.household .card-head button:has-text("Add")');
    await page.fill('.sheet input[inputmode=decimal]', '30');
    await page.fill('.sheet input[aria-label="What for"]', 'Big shop');
    await page.click('.sheet button[type=submit]');
    await page.waitForSelector('.sheet', { state: 'detached' });
    await page.waitForSelector('.household-entry');
    const e = mk.db.household_entries[0];
    ok(e && e.amount === 30 && e.paid_by === 'u1' && e.shared_with.length === 2, 'household: shared entry saved, split between both');
    ok(mk.db.expenses.some((x) => x.amount === 15 && x.note === 'Big shop #household'), 'household: my share added to my own spending');
    ok(/You’re owed/.test(await page.textContent('.household-hero')) && /£15\.00/.test(await page.textContent('.household-hero')), 'household: balance shows I’m owed £15');
    ok(/Ben pays You/.test(await page.textContent('.settle-list')), 'household: settle-up suggestion');
    mk.db.household_plan = 'pro';
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.waitForSelector('.premium-card');
    await page.waitForFunction(() => /through your household/.test(document.querySelector('.premium-card')?.textContent ?? ''));
    ok(!(await page.isVisible('.premium-chip')), 'family plan: Pro through the household, nothing to upgrade');
    ok(errs.filter((x) => !/localStorage/.test(x)).length === 0, 'household: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('invite friends and gift codes', async () => {
    const ctx = await newCtx();
    const db = withPlans(sampleDb(), { referral_days: 30, gifts_enabled: true });
    db.app_settings[0].paywall_enabled = true;
    db.profiles[0].is_admin = false;
    db.referrals = [{ referrer: 'u1', referred: 'x1', rewarded_at: '2026-12-01' }, { referrer: 'u1', referred: 'x2', rewarded_at: null }];
    db.gifts = [
      { code: 'FRIEND234567', tier: 'pro', months: 3, buyer: 'someone', created_at: '2026-11-01', redeemed_at: null, redeemed_by: null },
      { code: 'MYGIFT234567', tier: 'plus', months: 12, buyer: 'u1', created_at: new Date().toISOString(), redeemed_at: null, redeemed_by: null },
    ];
    const mk = await mockSupabase(ctx, { db, meta: { onboarded: true } });
    await ctx.route('https://checkout.stripe.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Stripe checkout</h1>' }));
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '?signup&ref=abcd2345');
    await page.waitForSelector('.tabbar');
    await page.waitForFunction(() => !localStorage.getItem('kasa-ref'));
    ok(mk.rpcCalls.some((r) => r.fn === 'claim_referral' && r.args.code === 'ABCD2345'), 'referral: invite link claimed after signing in');
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.waitForSelector('#invite-friends');
    const inv = await page.textContent('#invite-friends');
    ok(/\?signup&ref=MYC0DE23/.test(inv) && /2 friends joined · 1 reward earned/.test(inv), 'referral: link and progress shown');
    ok(/MYGI FT23 4567/.test(await page.textContent('#gifts')), 'gifts: my unused code shown to share');
    await page.click('#gifts button:has-text("Give Kasa Finance Premium as a gift")');
    await page.click('.sheet button[role=radio]:has-text("Pro")');
    await page.click('.sheet button[role=radio]:has-text("12 months")');
    ok(/£59\.99/.test(await page.textContent('.gift-price')), 'gifts: 12 months of Pro priced at the yearly price');
    await Promise.all([page.waitForURL(/checkout\.stripe\.com/), page.click('.sheet button:has-text("Continue to secure payment")')]);
    const call = mk.billing.calls.at(-1);
    ok(call.action === 'gift' && call.plan === 'pro' && call.months === 12, 'gifts: one-off checkout for the chosen gift');
    await page.goto(BASE + '#gift-thanks');
    await page.waitForSelector('.sheet .gift-code');
    ok(/MYGI FT23 4567/.test(await page.textContent('.sheet')), 'gifts: code shown after paying');
    await page.click('.sheet button:has-text("Done")');
    await page.goto('about:blank');
    await page.goto(BASE + '#settings');
    await page.fill('#gifts input[aria-label="Gift code"]', 'friend 2345 67');
    await page.click('#gifts button:has-text("Redeem")');
    await page.waitForFunction(() => /Pro/.test(document.querySelector('.premium-card .pill')?.textContent ?? ''));
    ok(mk.db.profiles[0].premium_source === 'gift', 'gifts: friend’s code redeemed for Pro');
    ok(errs.filter((x) => !/localStorage/.test(x)).length === 0, 'gifts: no console errors ' + errs.join(' | '));
    await ctx.close();
  });

  await test('accessibility', async () => {
    const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
    const problems = async (page) => (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`);
    for (const colorScheme of ['light', 'dark']) {
      const ctx = await newCtx({ colorScheme });
      await mockSupabase(ctx, { meta: { onboarded: true } });
      const page = await ctx.newPage();
      for (const h of ['home', 'months', 'spending', 'income', 'bills', 'goals', 'settings', 'admin']) {
        await page.goto(BASE + '#' + h);
        await page.reload();
        await page.waitForSelector('.tabbar');
        await page.waitForTimeout(600);
        if (h === 'settings') for (const g of await page.$$('.sgroup-head')) await g.click();
        const p = await problems(page);
        ok(p.length === 0, `accessibility (${colorScheme}): #${h} passes WCAG 2.1 AA checks ${p.join(' | ')}`);
      }
      await ctx.close();
    }
    const ctx = await newCtx();
    await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('.fab');
    await page.focus('.fab');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.sheet');
    ok(await page.evaluate(() => !!document.activeElement?.closest('.sheet')), 'accessibility: focus moves into an opened sheet');
    for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
    ok(await page.evaluate(() => !!document.activeElement?.closest('.sheet')), 'accessibility: Tab stays inside the sheet');
    await page.waitForFunction(() => document.getAnimations().every((an) => an.playState !== 'running'));
    const p = await problems(page);
    ok(p.length === 0, 'accessibility: add-entry sheet passes ' + p.join(' | '));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.sheet', { state: 'detached' });
    ok(await page.evaluate(() => document.activeElement?.classList.contains('fab')), 'accessibility: focus returns to the button that opened it');
    ok((await page.getAttribute('meta[name=viewport]', 'content')).indexOf('maximum-scale') < 0, 'accessibility: pinch-zoom allowed');
    await ctx.close();
  });

  await test('Polish', async () => {
    const ctx = await newCtx();
    await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    const errs = errorsOf(page);
    await page.goto(BASE + '#settings');
    await page.waitForSelector('.settings-list');
    await Promise.all([page.waitForNavigation(), page.click('button[lang="pl"]')]);
    await page.waitForSelector('.tabbar');
    const tabs = await page.textContent('.tabbar');
    ok(/Start/.test(tabs) && /Wydatki/.test(tabs) && /Rachunki/.test(tabs) && /Oszczędności/.test(tabs), 'Polish: tab bar translated');
    ok((await page.getAttribute('html', 'lang')) === 'pl', 'Polish: page language set');
    await page.click('.tabbar button:has-text("Start")');
    await page.waitForSelector('.hero-tiles');
    ok(/Zostało w tym miesiącu/.test(await page.textContent('.hero')), 'Polish: dashboard translated');
    ok(/Grudzień|Styczeń|Luty|Marzec|Kwiecień|Maj|Czerwiec|Lipiec|Sierpień|Wrzesień|Październik|Listopad/.test(await page.textContent('body')) || /Gru|Sty|Lut|Mar|Kwi|Maj|Cze|Lip|Sie|Wrz|Paź|Lis/.test(await page.textContent('.hero')), 'Polish: month names in Polish');
    ok(/Paliwo|Zakupy spożywcze/.test(await page.textContent('.catbars')), 'Polish: default category names shown in Polish');
    await page.click('.tabbar button:has-text("Wydatki")');
    await page.waitForSelector('.page');
    ok(/\d+ wpis(y|ów)?\b/.test(await page.textContent('body')), 'Polish: plural "wpisów/wpisy" used');
    ok(errs.length === 0, `Polish: no console errors ${errs.join(' | ')}`);
    await ctx.close();
    const c2 = await newCtx();
    await c2.addInitScript(() => { localStorage.setItem('storage-notice-ok', '1'); localStorage.setItem('seen-site', '1'); });
    const p2 = await c2.newPage();
    await p2.goto(BASE);
    await p2.waitForSelector('.lang-compact');
    await Promise.all([p2.waitForNavigation(), p2.click('.lang-compact button[lang="pl"]')]);
    await p2.waitForSelector('input[type=email]');
    ok(/Zaloguj się/.test(await p2.textContent('.login-card')), 'Polish: sign-in page switches language');
    await c2.close();
  });

  await test('desktop layout', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'en-GB' });
    await mockSupabase(ctx, { meta: { onboarded: true } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('.sidebar');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    ok(!overflow, 'desktop: no sideways scroll');
    await ctx.close();
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'en-GB' });
    await c2.addInitScript(() => { localStorage.setItem('storage-notice-ok', '1'); localStorage.setItem('seen-site', '1'); });
    const p2 = await c2.newPage();
    await p2.goto(BASE);
    await p2.waitForSelector('.login-points');
    ok(await p2.isVisible('.login-points'), 'desktop login: feature list beside the form');
    await c2.close();
  });

  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nAll end-to-end tests passed.');
  process.exit(failures ? 1 : 0);
})();
