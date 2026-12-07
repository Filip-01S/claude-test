# Kasa

**Kasa** – a private, mobile-first personal finance tracker – income, spending, bills and savings goals in £ – built as an installable web app (PWA) for iPhone.

## Features

- **Dashboard** – what's left this month (with carry-over), income vs spending, upcoming bills, spending by category, 6-month trend.
- **Quick add** – tap **+**, type the amount, tap a category. Done.
- **Income & spending** – editable categories and income sources, filter by month and category, edit or delete anything.
- **Bills & recurring payments** – due-soon and overdue highlighting; mark as paid to log it and move the due date on.
- **Savings goals** – target, date, progress and how much to save per month.
- **Months that roll over** – late-month pay can count towards the next month; leftover money can carry forward.
- **Monthly analytics** – month-on-month comparisons, daily spending, category breakdown and an all-months table.
- **Bank statement import** – Lloyds/Halifax PDF statements, or CSV exports from Monzo, Starling, Revolut, Barclays, Nationwide, HSBC and most UK banks, plus Polish banks (PKO BP, mBank, ING, Santander, Pekao, Millennium – złoty converted at the NBP rate for each day) – read on the device, auto-categorised, with duplicate detection and a check against the statement's own totals.
- **Payday countdown** – one or more paydays (e.g. the 15th and the 30th from different sources): days to the next one and one-tap logging of expected pay.
- **Safe to spend today** – what's left after bills still due before payday and the share of income you want to keep, spread over the days left.
- **Automatic entries** – bills (direct debits) and paydays can log themselves on the day.
- **Spotted subscriptions** – regular payments found in your spending, one tap to add as a bill.
- **Category targets with carry-over** – unspent money rolls into next month (and overspending takes from it).
- **First-run set-up** – payday, regular bills and how much to keep, in about a minute.
- **Tax pot** – for limited-company income: set aside a % each UK tax year and track what's in the pot.
- **Face ID lock** – optional passkey lock on each device.
- **Log with Siri** – an iPhone Shortcut can add spending by voice via a `#add?amount=…&note=…` link.
- **Search** across all your spending and income.
- **Spending calendar** heatmap, **streaks** (logging and no-spend days) and a **Year in review**.
- **Net worth** from your account balances – statement imports can update a balance automatically.
- **Categorisation rules** ("contains GREGGS → Eating out") for imports, Siri and existing entries.
- **Split** a transaction across categories.
- **Offline logging** – entries added without signal are kept on the device and synced automatically.
- **Monthly backup** prompt and **bills in your calendar** (repeating events with a reminder the day before).
- **CSV export**, **delete all data** and **delete my account**.
- **Contact & complaints** – messages to the owner with replies in the app; the admin inbox tracks the 30-day acknowledgement deadline.
- **Two-factor sign-in** with an authenticator app (required for admins).
- **Invoices** – create numbered invoices with line items and VAT, download them as PDFs, track unpaid and overdue ones, and mark them paid to log the income. Expected payments show in the forecast.
- **Cash-flow forecast, price-rise alerts, a yearly bills pot and a debt planner.**
- **Kasa Premium** – optional paid tier (Stripe); the admin decides which features are Premium. See [`docs/stripe-setup.md`](docs/stripe-setup.md).
- **English and Polish** – switch in Settings or on the sign-in page (Polish is picked automatically on Polish phones). Text lives in `src/lib/i18n/`; `npm run test:unit` fails if any string lacks a translation.
- UK formats throughout (£, DD/MM/YYYY), light and dark mode.

## Privacy & security

- **Accounts by approval:** people can request access from the login screen, but new accounts can't read or store anything until the owner approves them in the in-app **Admin** page (owner only). Accounts the owner creates in Supabase with a temporary password must choose their own password on first sign-in. Set up with [`002_accounts_and_approval.sql`](supabase/migrations/002_accounts_and_approval.sql); [`003_admin_tools.sql`](supabase/migrations/003_admin_tools.sql) adds account details (last sign-in, entry counts – never contents), notes, admin roles, account deletion and an activity log. Admin also has its own page at `/admin/` with a separate sign-in, so the owner can stay signed in there while testing the app with another account in a different tab, plus a switch to preview the app as a free user.
- Data lives in Supabase with **Row Level Security** on every table – a signed-in user can only read or change their own rows, and logged-out requests are refused. See [`supabase/schema.sql`](supabase/schema.sql).
- The frontend only ever uses the Supabase project URL and **publishable** key, supplied at build time; no secret keys are used anywhere.
- A Content-Security-Policy restricts the page to this site and its own Supabase project.
- Bank statements are parsed in the browser; only the rows you choose are saved.
- Versioned **terms of use** (`#terms`) agreed at sign-up (with 18+ confirmation) and again when they change; a full UK GDPR **privacy notice** (`#privacy`). [`004_public_launch.sql`](supabase/migrations/004_public_launch.sql) adds terms acceptance, self-service account deletion, messages/complaints and two-factor for admin actions.
- **IOUs** (Income → IOUs): who owes you and what you owe, per-person balances, even bill splitting and settling up. Needs [`009_ious.sql`](supabase/migrations/009_ious.sql).
- **UK dates** (Bills page): Self Assessment, tax-year/ISA and council tax deadlines, plus your MOT, car tax, TV licence, passport and photocard renewals – shown as they get close, with links to official guidance, and included in push reminders.
- **Złoty entries** (on by default in Polish, or in Settings → Language): type an amount in zł and it is saved in £ at the NBP mid rate for that day, keeping the złoty amount in the note. Offline, type the rate yourself. The Spending page totals what you spent in złoty.
- **Tags**: `#words` in notes group spending across categories, with totals and one-tap filters.
- Optional **end-to-end encryption** (Settings → Security): amounts, names and notes are sealed on the device with AES-GCM, using a key derived from a passphrase (PBKDF2, 600,000 rounds), before they're saved. The key stays on the device; dates, categories and invoice numbers stay readable for sorting. Needs [`008_encryption.sql`](supabase/migrations/008_encryption.sql).
- Optional Cloudflare Turnstile **CAPTCHA** on sign-in and sign-up (set `VITE_TURNSTILE_SITE_KEY`).
- No cookies, analytics or tracking. Only strictly necessary device storage is used (sign-in session and your settings), which is explained on the in-app **Privacy & cookies** page (`#privacy`). Savings suggestions are estimates, not financial advice.

## Tech

Vite · React · TypeScript · Supabase (auth + Postgres) · vite-plugin-pwa · PDF.js · GitHub Pages via GitHub Actions.

## Development

```bash
npm install
cp .env.example .env   # add your own Supabase URL and publishable key
npm run dev
```

`npm run build` type-checks and builds to `dist/`. Pushing to `main` deploys via `.github/workflows/deploy.yml`.

### Tests

Run on every pull request by `.github/workflows/test.yml`:

```bash
npm run test:unit   # bank CSV formats
npm run test:e2e    # browser tests against a build with Supabase mocked
npm run test:sql    # row-level security and every migration, on a throwaway Postgres (needs PGHOST etc.)
```

### Going public

See [`docs/launch-checklist.md`](docs/launch-checklist.md) and the compliance records in [`docs/compliance/`](docs/compliance/).

## Install on iPhone

Open the site in **Safari** → **Share** → **Add to Home Screen**.
