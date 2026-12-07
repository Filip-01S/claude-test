# Setting up Premium payments (Stripe)

Kasa Premium is sold through Stripe. Kasa never handles card details. When someone taps **Continue to secure payment**, a small server function (`stripe-billing`) creates a Stripe Checkout page just for them. Stripe then tells Kasa (`stripe-webhook`) when they've paid, renewed, failed a payment or cancelled.

Do these steps in **test mode** first (the toggle at the top of the Stripe dashboard), try a payment with Stripe's test card `4242 4242 4242 4242`, then repeat them in live mode.

## 1. Create your Stripe account (about 10 minutes)

1. Sign up at <https://dashboard.stripe.com/register>.
2. Complete **Activate payments**. Stripe asks whether you're an individual / sole trader or a company, for your address, date of birth and the bank account payouts go to, and for some identity checks. Only you can do this.
3. Under **Settings → Business → Public details**, set the business name customers see, e.g. "Kasa", and a support email.

## 2. Create the product and price

> **Already done in your test sandbox ("Kasa – Finance sandbox"):** product `Kasa Premium`, price `price_1UjziyCS2c60jnDjphoEh2Ls` (£2.99 a month, VAT-inclusive, lookup key `kasa_premium_monthly`) and portal configuration `bpc_1Ujzj6CS2c60jnDj30Dhfk99`. Repeat this section in live mode when you go live; the IDs will be different.

1. Go to **Product catalogue → Add product**, name it `Kasa Premium`.
2. Set **Tax category** to *Software as a service (SaaS) – personal use*.
3. Set **Pricing** to *Recurring*, **£2.99**, *Monthly*, and **Include tax in price** to *Yes*.
4. Save, then copy the price ID (`price_…`).

## 3. Set up the customer portal (how people cancel or change card)

1. Go to **Settings → Billing → Customer portal**.
2. Allow customers to **cancel subscriptions** *at end of billing period*, **update payment methods** and **view invoice history**.
3. Add links to your privacy notice (`…/#privacy`) and terms (`…/#terms`), then save.

Kasa signs people straight into their own portal from **Settings → Premium**. They don't need an email link.

## 4. Failed payments and tax (Stripe dashboard)

1. **Settings → Billing → Revenue recovery → Retries**: turn on **Smart Retries** and choose what happens when all retries fail. *Cancel the subscription* is the simplest.
2. **Revenue recovery → Emails**: turn on the emails for **failed payments** and **expiring cards**, linking to the customer portal.
3. **Settings → Billing → Automatic card updates**: leave on.
4. **Tax → Registrations → Monitor thresholds**: turn on threshold monitoring. It's free and warns you before you have to register for VAT anywhere. You don't collect tax yet.

While a payment is failing, Kasa shows a warning with an **Update card** button and keeps Premium on while Stripe retries.

## 5. Create the restricted key

**Developers → API keys → Create restricted key**, named `Kasa server`, with:

| Resource | Permission |
|---|---|
| Customers | Write |
| Checkout Sessions | Write |
| Customer portal | Write |
| Subscriptions | Read |

Everything else stays *None*. Copy it (`rk_…`).

## 6. Deploy the two Edge Functions (Supabase)

In **Supabase → Edge Functions → Deploy a new function → Via editor**:

| Function name | File | Verify JWT |
|---|---|---|
| `stripe-billing` | `supabase/functions/stripe-billing/index.ts` | **On** (only signed-in users) |
| `stripe-webhook` | `supabase/functions/stripe-webhook/index.ts` | **Off** (Stripe can't sign in; the code checks Stripe's signature instead) |

Check each function's URL ends with its name. Supabase's editor sometimes deploys under a random address (like `clever-handler`). That's fine for the webhook, since Stripe uses whatever URL you give it. For `stripe-billing`, either deploy it again with the name set in the box next to **Deploy function**, or add a GitHub repository variable `VITE_BILLING_FUNCTION` set to the random name and redeploy the site.

Copy the `stripe-webhook` URL, e.g. `https://<project>.supabase.co/functions/v1/stripe-webhook`.

## 7. Connect Stripe to the webhook

1. **Developers → Webhooks → Add endpoint**, paste the `stripe-webhook` URL.
2. Choose these events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`.
3. Save, then reveal the **Signing secret** (`whsec_…`).

## 8. Add the settings to Supabase

**Edge Functions → Secrets**:

| Name | Value |
|---|---|
| `STRIPE_SECRET_KEY` | the restricted key (`rk_…`) |
| `STRIPE_WEBHOOK_SECRET` | the signing secret (`whsec_…`) |
| `STRIPE_PRICE_ID` | the price ID (`price_…`) |
| `STRIPE_PORTAL_CONFIGURATION` | optional: a portal configuration ID (`bpc_…`); leave out to use the dashboard's |
| `APP_URL` | optional: only when Kasa moves to its own domain, e.g. `https://kasa.app/` |

The two secrets live only in Supabase. Never put them in the app, in GitHub or in a chat.

## 9. Switch it on in Kasa

1. Run `supabase/migrations/005_premium.sql` in the Supabase SQL editor, if you haven't already, then `010_server_function_grants.sql`. Without 010, newer Supabase projects block the functions with "permission denied" (42501).
2. In Kasa, go to **Admin → Premium**: tick which features are Premium, check the price text and turn **Paywall** on.
3. The payment link and portal link fields are now optional. Kasa only uses them if the `stripe-billing` function isn't deployed.
4. Use **Admins always have Premium** to choose whether you keep everything. Turn it off to see Kasa as a free user would.

## 10. Test (in the sandbox)

1. Sign in as a non-admin test account and tap **Unlock with Premium → Continue to secure payment**. Pay with `4242 4242 4242 4242`, any future date and any CVC.
2. You're sent back to Kasa, and Premium switches on within a few seconds.
3. Tap **Continue to secure payment** again: Kasa says you already have Premium instead of charging twice.
4. **Settings → Premium → Manage or cancel subscription** opens your own portal. Cancel: Kasa shows *Premium until … (cancelled)*.
5. To test a failed renewal: in the portal, change the card to `4000 0000 0000 0341` (it can be saved but every charge is declined). Then use a [test clock](https://docs.stripe.com/billing/testing/test-clocks), or wait for the renewal: Kasa shows the *payment didn't go through* warning.
6. If something doesn't switch on, look at **Stripe → Developers → Webhooks → your endpoint → Event deliveries**, and at **Supabase → Edge Functions → Logs**.

## Before taking real money

See `docs/launch-checklist.md`:
- pay the ICO data protection fee;
- register with HMRC as a sole trader or company;
- get a solicitor to review the terms;
- keep sales records (Stripe's reports cover this).

VAT is only due once your turnover passes £90,000.
