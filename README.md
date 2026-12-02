# Pocket Ledger 💷

A private, mobile-first personal finance tracker: income, spending, bills and savings goals in £.
Built with Vite + React + TypeScript, backed by Supabase, and installable on your iPhone home screen.

**Live app:** https://filip-01s.github.io/claude-test/ (once deployed – see below)

## Features

- **Dashboard** – this month's income, spending, what's left (and what's left after bills still due), upcoming bills, spending-by-category donut, income vs spending for the last 6 months.
- **Quick add** – tap **+**, type the amount, tap a category. Saved in three taps (with Undo). Add a note or change the date first if you want.
- **Income** – log payments by source (BluePortal apprenticeship, Melonly Ltd, my limited company, Other – all editable).
- **Spending** – editable categories with emoji, filter by month and category, tap any entry to edit or delete.
- **Bills & recurring payments** – weekly/fortnightly/monthly/quarterly/yearly/one-off, highlighted amber when due within 7 days and red when overdue. Tap ✓ to log the payment as spending and move the due date on.
- **Savings goals** – target, target date, saved so far, progress bar and the monthly amount needed to hit your date.
- **Months that roll over** – pay received late in a month (from the 25th by default, adjustable in Settings → Months & pay day) counts towards the *next* month, so being paid on 30 Nov funds December. Optionally run spending on the same pay-day-to-pay-day cycle, and carry money left (or overspent) into the next month.
- **Monthly analytics** – for each month: left over, carried in/out, income and spending vs last month, % of income kept, average spend per day, daily spending chart, category breakdown with month-on-month change, income by source, biggest purchases, and an all-months table.
- **Bank statement import** – Settings → *Import bank statement* (or the 🏦 Import button on Spending/Income). Reads Lloyds **PDF statements** (new and older layouts, multi-page) and CSV exports (most UK banks), auto-categorises spending (Tesco → Groceries, Shell → Fuel, Direct Debits → Bills…, and it learns from how you've categorised a merchant before), matches income to your sources, and unticks anything already in the app. You review and adjust everything before it's saved. The file is read on your device; nothing goes to any third party.
- **CSV export** – everything in one file (or spending / income only). Dates are DD/MM/YYYY.
- Light / dark / automatic theme, works offline-first as a PWA (data always comes live from Supabase).

## Security model

- Login is Supabase email + password, or a one-time email link/code. There is no sign-up screen and the app never creates accounts.
- Every table has a `user_id` column defaulting to `auth.uid()`, Row Level Security is enabled, and there are select/insert/update/delete policies so a signed-in user can only ever touch their own rows. The logged-out (`anon`) role has no table privileges at all.
- The frontend only ever contains the **project URL** and **publishable key** (`sb_publishable_…`). These are designed to be public; RLS is what protects your data. **Never** put a secret / `service_role` key in this app, in `.env`, or in GitHub.
- Sessions persist on the device (you stay signed in); use **Settings → Log out** to sign out.

---

## 1. Supabase setup

### 1a. Create the tables and security policies

Open your project → **SQL Editor** → **New query**, paste everything below (it's also in [`supabase/schema.sql`](supabase/schema.sql)) and click **Run**. It's safe to run again.

```sql
-- =====================================================================
-- Pocket Ledger – database schema
-- Run this whole file once in Supabase: Dashboard → SQL Editor → New query.
-- Safe to re-run: it only creates things that don't exist yet and
-- (re)creates the policies.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Lookup lists (editable in the app) ----------

create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  emoji       text,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.income_sources (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

-- ---------- Money in / money out ----------

create table if not exists public.income (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric(12, 2) not null check (amount > 0),
  source_id   uuid references public.income_sources (id) on delete set null,
  date        date not null default current_date,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

create table if not exists public.expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric(12, 2) not null check (amount > 0),
  category_id uuid references public.categories (id) on delete set null,
  date        date not null default current_date,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

-- ---------- Bills & recurring payments ----------

create table if not exists public.bills (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  amount      numeric(12, 2) not null check (amount >= 0),
  frequency   text not null default 'monthly'
              check (frequency in ('weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly', 'once')),
  next_due    date not null,
  category_id uuid references public.categories (id) on delete set null,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

-- ---------- Savings goals ----------

create table if not exists public.savings_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  target_amount numeric(12, 2) not null check (target_amount > 0),
  saved_amount  numeric(12, 2) not null default 0 check (saved_amount >= 0),
  target_date   date,
  created_at    timestamptz not null default now()
);

-- ---------- Indexes ----------

create index if not exists income_user_date_idx    on public.income (user_id, date desc);
create index if not exists expenses_user_date_idx  on public.expenses (user_id, date desc);
create index if not exists bills_user_due_idx      on public.bills (user_id, next_due);
create index if not exists categories_user_idx     on public.categories (user_id);
create index if not exists income_sources_user_idx on public.income_sources (user_id);
create index if not exists savings_goals_user_idx  on public.savings_goals (user_id);

-- ---------- Row Level Security ----------
-- Every table: RLS on, and a user can only see/change rows where user_id = their own id.
-- The anon (logged-out) role gets no table privileges at all.

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'income_sources', 'income', 'expenses', 'bills', 'savings_goals']
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke all on table public.%I from public', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    execute format('drop policy if exists "own rows: select" on public.%I', t);
    execute format('drop policy if exists "own rows: insert" on public.%I', t);
    execute format('drop policy if exists "own rows: update" on public.%I', t);
    execute format('drop policy if exists "own rows: delete" on public.%I', t);

    execute format($p$create policy "own rows: select" on public.%I
                      for select to authenticated
                      using ((select auth.uid()) = user_id)$p$, t);
    execute format($p$create policy "own rows: insert" on public.%I
                      for insert to authenticated
                      with check ((select auth.uid()) = user_id)$p$, t);
    execute format($p$create policy "own rows: update" on public.%I
                      for update to authenticated
                      using ((select auth.uid()) = user_id)
                      with check ((select auth.uid()) = user_id)$p$, t);
    execute format($p$create policy "own rows: delete" on public.%I
                      for delete to authenticated
                      using ((select auth.uid()) = user_id)$p$, t);
  end loop;
end
$$;

-- ---------- Check (optional) ----------
-- Should list all six tables with rowsecurity = true:
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';
```

Check it worked: **Table Editor** should show six tables, each with an "RLS enabled" badge.

### 1b. Turn off public sign-ups

**Authentication → Sign In / Providers** (called *Auth → Settings* in older dashboards):

- Turn **off** "Allow new users to sign up".
- Make sure the **Email** provider is enabled.

> When this app was set up (Dec 2026) sign-ups were still **on** for this project – please switch them off so nobody else can create an account with the publishable key.

### 1c. Create your one user

**Authentication → Users → Add user → Create new user**: enter your email and a strong password and tick **Auto Confirm User**. That's the only account that will exist.

### 1d. One-time email sign-in (magic link + code)

The login screen has **"Email me a one-time sign-in link instead"**. It only works for your existing user (the app sends `create_user: false`). To enable it:

1. **Authentication → Sign In / Providers → Email**: make sure the Email provider is enabled.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://filip-01s.github.io/claude-test/`
   - **Redirect URLs** → Add URL: `https://filip-01s.github.io/claude-test/` (and `http://localhost:5173/claude-test/` if you use it locally).
   Without this, the link in the email points at `localhost` and won't work.
3. **Authentication → Emails → Templates → Magic Link**: add the code so you can sign in inside the home-screen app. For example, replace the body with:

   ```html
   <h2>Sign in to Pocket Ledger</h2>
   <p>Your code: <strong>{{ .Token }}</strong></p>
   <p>Or <a href="{{ .ConfirmationURL }}">tap here to sign in</a>.</p>
   ```

**On iPhone, type the code rather than tapping the link.** A link opens in Safari, which keeps a separate login from the home-screen app; the code signs in the app you're actually using. Codes expire after an hour (Authentication → Sign In / Providers → Email → "Email OTP expiration").

Supabase's built-in email service is rate-limited (a few emails per hour) and meant for testing. If you hit the limit, use your password, or set up custom SMTP under **Authentication → Emails → SMTP Settings**.

---

## 2. Run it locally

```bash
npm install
cp .env.example .env   # then fill in the two values
npm run dev
```

`.env` (gitignored – never committed):

```
VITE_SUPABASE_URL=https://zhirjxwbqzojojkdhyjl.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Other scripts: `npm run build` (typecheck + production build), `npm run preview`, `npm run icons` (re-render PNG icons from `public/favicon.svg`).

## 3. Deploy to GitHub Pages

### 3a. Add the secrets

GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**, add both:

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://zhirjxwbqzojojkdhyjl.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | your `sb_publishable_…` key |

### 3b. Enable Pages

1. GitHub Pages needs a **public** repo on a free plan: **Settings → General → Danger Zone → Change visibility → Public**. (Nothing secret is in the code – your data stays locked behind login + RLS.)
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### 3c. Deploy

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds with the right base path (`/claude-test/`) and publishes. You can also run it manually from the **Actions** tab ("Run workflow"). The site appears at **https://filip-01s.github.io/claude-test/**.

If you ever rename the repo, the workflow picks up the new name automatically; for local builds set `VITE_BASE=/new-name/`.

## 4. Importing from Lloyds

1. In the Lloyds app or internet banking, open your current account → **Statements**, pick a month and save it as a **PDF** (in the app: Share → *Save to Files*).
2. In Pocket Ledger: **Settings → Import bank statement** (or 🏦 **Import** on Spending) → **Choose statement** → pick the PDF.
3. Check the categories, untick anything you don't want (e.g. transfers to your own savings), and tap **Import**.

How it works: the PDF is read **on your device** with PDF.js – it finds the statement's column headings (Date, Description, Type, Money In, Money Out, Balance) and uses their positions to read each row. Opening/closing balance lines are ignored and wrapped descriptions are joined. Nothing is uploaded anywhere except the rows you choose, into your own database.

Importing the same statement twice is safe – rows already in the app are detected and unticked. Scanned (image-only) or password-protected PDFs can't be read; CSV exports work too if your online banking offers them.

## 5. Add it to your iPhone home screen

1. Open **https://filip-01s.github.io/claude-test/** in **Safari** (it must be Safari).
2. Tap the **Share** button (square with an arrow).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open **Ledger** from your home screen and sign in once – it stays signed in.

It runs full-screen like a native app. Updates install automatically the next time you open it.

---

## Project layout

```
supabase/schema.sql        tables, indexes, RLS policies
src/lib/supabase.ts        Supabase client (publishable key only)
src/lib/data.tsx           data loading + insert/update/delete
src/lib/format.ts          £ formatting, DD/MM/YYYY dates, bill schedules
src/lib/csv.ts             CSV export (share sheet on iPhone)
src/components/            quick-add sheet, charts, shared UI
src/pages/                 Dashboard, Transactions, Bills, Goals, Settings, Login
.github/workflows/deploy.yml   GitHub Pages deploy
```
