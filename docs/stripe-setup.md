# Setting up Premium payments (Stripe)

Kasa Finance Premium is sold through Stripe. Kasa Finance never handles card details. When someone taps **Continue to secure payment**, a small server function (`stripe-billing`) creates a Stripe Checkout page just for them. Stripe then tells Kasa Finance (`stripe-webhook`) when they've paid, renewed, failed a payment or cancelled.

Do these steps in **test mode** first (the toggle at the top of the Stripe dashboard), try a payment with Stripe's test card `4242 4242 4242 4242`, then repeat them in live mode.

## 1. Create your Stripe account (about 10 minutes)

1. Sign up at <https://dashboard.stripe.com/register>.
2. Complete **Activate payments**. Stripe asks whether you're an individual / sole trader or a company, for your address, date of birth and the bank account payouts go to, and for some identity checks. Only you can do this.
3. Under **Settings → Business → Public details**, set the business name customers see, e.g. "Kasa Finance", and a support email.

## 2. Create the plans (products and prices)

Kasa Finance sells two plans, **Plus** and **Pro**, each billed monthly or yearly. Every feature needs Free, Plus or Pro; you choose which in **Admin → Plans**. Pro includes everything in Plus.

> **Already done in your test sandbox ("Kasa – Finance sandbox"):**
>
> | Plan | Product | Monthly price | Yearly price |
> |---|---|---|---|
> | Plus | `prod_VlWmjal4PpD37M` | `price_1UjziyCS2c60jnDjphoEh2Ls` (£2.99) | `price_1Uk0wOCS2c60jnDjSiGfnhR0` (£29.99) |
> | Pro | `prod_VlY22nAC3fxgHS` | `price_1Uk0wPCS2c60jnDjK2AQZ9PD` (£5.99) | `price_1Uk0wPCS2c60jnDjsELIssWI` (£59.99) |
>
> All are VAT-inclusive, and each price has the metadata `kasa_tier` = `plus` or `pro`. The portal configuration is `bpc_1Ujzj6CS2c60jnDj30Dhfk99`. Repeat this section in live mode when you go live; the IDs will be different.

For each plan:

1. Go to **Product catalogue → Add product** and name it, e.g. `Kasa Finance Plus`.
2. Set **Tax category** to *Software as a service (SaaS) – personal use*.
3. Add a *Recurring* **monthly** price (e.g. **£2.99**) and a **yearly** one (e.g. **£29.99**). Set **Include tax in price** to *Yes* on both.
4. On each price, add the metadata `kasa_tier` with the value `plus` (or `pro`). This tells the webhook which plan someone bought.
5. Copy the four price IDs (`price_…`). They go in **Admin → Plans** (step 9), not in Supabase.

## 3. Set up the customer portal (how people cancel or change card)

1. Go to **Settings → Billing → Customer portal**.
2. Allow customers to **cancel subscriptions** *at end of billing period*, **update payment methods** and **view invoice history**.
3. Turn on **Customers can switch plans**, with *Prorate charges and credits*, and add both products with all four prices. This is how people move from Plus to Pro, or from monthly to yearly: Kasa Finance opens the portal on a page that shows the new price and asks them to confirm.
4. Add links to your privacy notice (`…/#privacy`) and terms (`…/#terms`), then save.

Kasa Finance signs people straight into their own portal from **Settings → Premium**. They don't need an email link.

## 4. Failed payments and tax (Stripe dashboard)

1. **Settings → Billing → Revenue recovery → Retries**: turn on **Smart Retries** and choose what happens when all retries fail. *Cancel the subscription* is the simplest.
2. **Revenue recovery → Emails**: turn on the emails for **failed payments** and **expiring cards**, linking to the customer portal.
3. **Settings → Billing → Automatic card updates**: leave on.
4. **Tax → Registrations → Monitor thresholds**: turn on threshold monitoring. It's free and warns you before you have to register for VAT anywhere. You don't collect tax yet.

While a payment is failing, Kasa Finance shows a warning with an **Update card** button and keeps Premium on while Stripe retries.

## 5. Create the restricted key

**Developers → API keys → Create restricted key**, named `Kasa server`, with:

| Resource | Permission |
|---|---|
| Customers | Write |
| Checkout Sessions | Write |
| Customer portal | Write |
| Subscriptions | Read (Write if you use admin billing, below) |
| Invoices | Read – only for admin billing |
| Charges and Refunds | Write – only for admin billing |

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
| `STRIPE_PRICE_ID` | optional: the Plus monthly price, used only when Admin → Plans has none |
| `STRIPE_PORTAL_CONFIGURATION` | optional: a portal configuration ID (`bpc_…`); leave out to use the dashboard's |
| `APP_URL` | optional: only when Kasa Finance moves to its own domain, e.g. `https://kasa.app/` |

The two secrets live only in Supabase. Never put them in the app, in GitHub or in a chat.

## 9. Switch it on in Kasa Finance

1. Run `supabase/migrations/005_premium.sql` in the Supabase SQL editor, if you haven't already, then `010_server_function_grants.sql`, `011_tiers_and_admin.sql` and `012_promo_and_new_features.sql`. Without 010, newer Supabase projects block the functions with "permission denied" (42501). 011 adds the plans; 012 adds promotion codes and the plans for the accountant pack, monthly report and savings challenges.
2. In Kasa Finance, go to **Admin → Plans and Premium**:
   - name the plans and enter their monthly and yearly prices (what Kasa Finance shows; keep them the same as in Stripe);
   - under **Stripe price ids**, paste the four price IDs from step 2;
   - choose **Free, Plus or Pro** for each feature;
   - optionally set a **free trial** (for people who have never subscribed) and how often free users are reminded;
   - turn **Paywall** on and save.
3. Turn **Plan 2** off to sell a single plan. Its features are then sold as part of Plan 1.
4. The backup payment links are optional. Kasa Finance only uses them if the `stripe-billing` function isn't deployed.
5. Use **Admins always have Premium** to choose whether you keep everything, or **Preview the app as a free user** to see it as a free user would, on your device only.

## 10. Test (in the sandbox)

1. Sign in as a non-admin test account, tap **Go Premium**, pick **Plus**, monthly, and continue. Pay with `4242 4242 4242 4242`, any future date and any CVC.
2. You're sent back to Kasa Finance, and Plus switches on within a few seconds. Pro features still show a Pro lock.
3. Tap **Go Pro** in the top bar and choose Pro, yearly: Stripe's portal shows the change and any credit, then switches the plan. Kasa Finance shows *Pro, yearly – renews …*.
4. Choosing the plan you already have says so instead of charging twice.
5. **Settings → Premium → Manage or cancel subscription** opens your own portal. Cancel: Kasa Finance shows *Premium until … (cancelled)*.
6. To test a failed renewal: in the portal, change the card to `4000 0000 0000 0341` (it can be saved but every charge is declined). Then use a [test clock](https://docs.stripe.com/billing/testing/test-clocks), or wait for the renewal: Kasa Finance shows the *payment didn't go through* warning.
7. If something doesn't switch on, look at **Stripe → Developers → Webhooks → your endpoint → Event deliveries**, and at **Supabase → Edge Functions → Logs**.

## Family plan (shared household)

With migration 014, a person paying for **Pro** can start a household (Spending → Household) and invite up to 5 others with a single-use code. Everyone in the household gets Pro for as long as the payer stays in it and keeps paying – no extra Stripe setup. Change which plan starting a household needs in **Admin → Plans** (*Shared household*). After running 014, update the `push-send` function so household members get notifications too.

## Invites and gift codes (migration 015)

Nothing extra to set up in Stripe – the same restricted key and webhook work:
- **Invites:** everyone gets a link in **Settings → Invite friends**. When a friend who signed up with it makes their first real payment (not a free trial), the webhook gives the inviter a month of Plus – or, if they already pay, a month's credit on their Stripe balance (needs the key's **Customers: write**, which it already has). Change the reward, or switch invites off, in **Admin → Invites and gifts**.
- **Gift codes:** **Settings → Gifts** sells 1, 3 or 12 months of Plus or Pro as a one-off payment (12 months costs the yearly price). The webhook makes the code when `checkout.session.completed` arrives, and the buyer sees it straight away. Gift payments appear in Stripe as ordinary one-off payments.
- Update `stripe-billing` and `stripe-webhook` after running 015.
- Before selling gifts for real, add a line to your terms about gift codes (e.g. they don't expire, can be used once, and can't be swapped for cash once used) and have your solicitor check it.

## Promotion codes (discounts)

1. In **Stripe → Product catalogue → Coupons**, create a coupon, e.g. *50% off, repeating, 3 months*.
2. Open the coupon and add a **promotion code** – the word people type, e.g. `LAUNCH50`. Tick *Only eligible for first-time orders* if it's for new subscribers only, and set an expiry date or a limit if you want one.
3. In **Kasa Finance → Admin → Plans**, switch on **Promotion codes** and save. The payment page now shows *Add promotion code*.

The sandbox already has `LAUNCH50` (50% off the first 3 months, first-time subscribers only) for testing. In live mode, create the coupon again – sandbox coupons don't carry over.

## Admin billing (refunds and cancellations from Admin)

Admin → Accounts → a Stripe subscriber shows their subscription, renewal date and last 12 invoices, with **Refund**, **Cancel at period end**, **Cancel now** and **Undo cancel**. It shows billing only, never anyone's entries, and every refund and cancel goes in the admin log. You must be signed in with two-factor.

1. Edit the restricted key (Developers → API keys → `Kasa server` → Edit) and set **Subscriptions: Write**, **Invoices: Read** and **Charges and Refunds: Write**. The key's value doesn't change, so nothing else needs updating.
2. Supabase → Edge Functions → **Deploy a new function** → name `admin-billing`, paste `supabase/functions/admin-billing/index.ts`, keep **Verify JWT** on. It uses the same `STRIPE_SECRET_KEY` secret.
3. If Supabase gave it a different name, add a GitHub variable `VITE_ADMIN_BILLING_FUNCTION` with that name and re-run the deploy.

A refund doesn't end Premium on its own: cancel the subscription too if that's what you want.

## Before taking real money

See `docs/launch-checklist.md`:
- pay the ICO data protection fee;
- register with HMRC as a sole trader or company;
- get a solicitor to review the terms;
- keep sales records (Stripe's reports cover this).

VAT is only due once your turnover passes £90,000.

## Updating the functions

When the code in `supabase/functions/` changes, paste the new `index.ts` into the same function in **Supabase → Edge Functions** and deploy it again. Keep the same name and the same **Verify JWT** setting. For the plans (migration 011), update `stripe-billing`, `stripe-webhook` and, if you use notifications, `push-send`. For promotion codes (migration 012), update `stripe-billing`. For gifts and invites (migrations 014–015), update `stripe-billing`, `stripe-webhook` and `push-send`.
