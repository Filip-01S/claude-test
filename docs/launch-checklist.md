# Going public: checklist

The app side is done: terms, privacy notice, complaints, two-factor, self-service deletion, CAPTCHA support, tests in CI. What's left needs you, because it involves accounts, fees or legal sign-off.

## 1. Now (free)

- [ ] **Run the database update.** Paste all of `supabase/migrations/004_public_launch.sql` into Supabase → SQL Editor → Run.
  - After that, you'll be asked to agree to the terms once.
  - The Admin page will ask you to set up two-factor. On iPhone the Passwords app works as the authenticator.
  - Recovery if you ever lose your authenticator: in the SQL editor, run `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'you@…');`
- [ ] **Say who runs Kasa.**
  - In GitHub: Settings → Secrets and variables → Actions → **Variables**, add `VITE_OPERATOR_NAME` (your name or company) and `VITE_CONTACT_EMAIL` (an address for privacy questions; a separate one from your personal email is wise).
  - Re-run the deploy. These appear in the privacy notice and terms, which the law requires.
- [ ] **Sign Supabase's data processing agreement** (see supabase.com/legal/dpa – it can be requested and signed online). Also note which **region** the project is in. If it's not in the UK or EU, update "Service providers and where data is stored" in `src/pages/Privacy.tsx`.
- [ ] **Turn on CAPTCHA** (optional but recommended before open sign-ups):
  1. In a free Cloudflare account, go to Turnstile → Add site and copy the site key and secret key.
  2. In Supabase, go to Authentication → Attack Protection → enable CAPTCHA → Turnstile, and paste the **secret** key there (never in GitHub).
  3. In GitHub Variables, add `VITE_TURNSTILE_SITE_KEY` with the **site** key, then redeploy.
- [ ] **Check the trademark.** Search "Kasa" in class 9 (software) and class 36 (financial services) on the UK trademark register: <https://trademarks.ipo.gov.uk>. If it's taken for finance apps, rename before you invest in the brand.
- [ ] **Fill in and sign** `docs/compliance/dpia.md` and `docs/compliance/records-of-processing.md`.

## 2. Before letting strangers in (costs money or needs registration)

- [ ] **ICO data protection fee:** £52 a year (£47 by Direct Debit) at <https://ico.org.uk/fee>. You need to pay it once you process other people's data as a business. The fixed penalty for not paying is £400.
- [ ] **HMRC:** register as a sole trader, or set up a limited company, once you start trading. A company keeps your personal assets separate from the business, which is worth considering when you hold other people's financial data.
- [ ] **Your own domain** (about £10 a year). Point it at GitHub Pages (Settings → Pages → Custom domain), then:
  - update `VITE_BASE` to `/` in `deploy.yml`;
  - add the domain in Supabase → Authentication → URL Configuration.
- [ ] **Supabase Pro** (about $25 a month). Free projects pause when inactive and don't include point-in-time backups.
- [ ] **Your own email sending** (Resend, Postmark and similar have free tiers). Supabase's built-in email only sends a handful of messages an hour. Set it up in Supabase → Authentication → SMTP Settings.
- [ ] **A solicitor's review** of the terms and privacy notice. These are written in good faith to cover the UK requirements, but they are not legal advice.
- [ ] **A separate test Supabase project**, so changes can be tried without touching real people's data.

## 3. Launch

- [ ] **Closed beta:** keep approvals on and invite 20–50 people. Use Admin → Messages for feedback.
- [ ] Remove `noindex` from `index.html` when you want search engines to find it.
- [ ] **Every few months:** delete declined accounts that are more than 6 months old (Admin → filter "Declined"), and review the DPIA.

## 4. Before charging money

- [ ] **Stripe.**
  - Checkout and Customer Portal for easy cancelling.
  - Webhooks go to a Supabase Edge Function. That needs the Stripe **secret** key stored as a Supabase secret: never in the app or this repo.
- [ ] **Clear information before purchase:**
  - prices shown including VAT;
  - what's included;
  - how to cancel;
  - the 14-day cancellation right (Consumer Contracts Regulations 2013).
- [ ] **Build for the DMCC Act subscription rules** (expected around 2027) now:
  - reminder notices before renewals;
  - easy online cancellation;
  - a cooling-off period after each renewal.
- [ ] **VAT:** registration becomes mandatory at £90,000 turnover.
- [ ] **Update the terms** (section 6) and bump `TERMS_VERSION` in `src/lib/legal.ts`. Everyone will be asked to agree again.

## Not needed

- **FCA authorisation:** not needed while Kasa only uses what people type in or upload themselves. Connecting to bank accounts (open banking) would need FCA registration as an account information service provider, or acting as an agent of one.
- **Cookie consent banner:** not needed. Kasa only uses strictly necessary storage. Adding analytics or marketing cookies would change that.
