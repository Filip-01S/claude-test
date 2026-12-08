# Kasa Finance

Kasa Finance is a money tracker I built for myself and opened up to other people. It's a web app you add to your phone's home screen, made for UK users (pounds, UK dates, UK tax year), with a Polish translation.

Live at https://filip-01s.github.io/claude-test/

## What it does

The basics: log income and spending, keep track of bills and savings goals, and see where the month is going. On top of that:

- a dashboard showing what's left this month, what's due before payday and roughly what's safe to spend today
- bank statement import (Lloyds/Halifax PDFs, CSVs from most UK banks and the big Polish ones). Statements are read on the phone and never uploaded
- bills that log themselves, spotted subscriptions, price-rise alerts and a cash-flow forecast
- monthly reports, a year in review, net worth, a tax pot and an accountant pack for the tax year
- invoices with PDF download, IOUs, a debt planner and savings challenges
- receipt photos, a shared household for splitting costs, and gift codes / invite rewards
- push reminders, Face ID lock, Siri shortcuts, offline logging, CSV export
- optional end-to-end encryption, where amounts and notes are encrypted on the phone before they're saved

There's a paid tier through Stripe. Which features are paid is set from the admin page.

## Privacy

Everyone's data sits in Supabase with row-level security on every table, so people can only ever see their own rows. Admins can see accounts but not what's in them. The app only has the project URL and the publishable key; secret keys live in Supabase and nowhere else. No ads, analytics or tracking cookies.

## Running it locally

```bash
npm install
cp .env.example .env
npm run dev
```

Put your own Supabase URL and publishable key in `.env`. Pushing to `main` builds and deploys to GitHub Pages.

The database is set up by running `supabase/schema.sql` and then everything in `supabase/migrations/` in order.

## Tests

```bash
npm run test:unit
npm run test:e2e
npm run test:sql
```

The SQL tests need a local Postgres (set `PGHOST` and friends). All three run on every pull request.

## Setting things up

- Payments: [docs/stripe-setup.md](docs/stripe-setup.md)
- Push notifications: [docs/notifications-setup.md](docs/notifications-setup.md)
- Emails: [docs/emails-setup.md](docs/emails-setup.md)
- Your own domain: [docs/custom-domain.md](docs/custom-domain.md)
- Google Play app: [docs/google-play.md](docs/google-play.md)
- Before going public: [docs/launch-checklist.md](docs/launch-checklist.md)

## On an iPhone

Open the site in Safari, tap Share, then Add to Home Screen.
