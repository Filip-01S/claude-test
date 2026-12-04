# Setting up Premium payments (Stripe)

Kasa Premium is sold through Stripe. Kasa never handles card details. The app sends people to a Stripe payment page, and Stripe tells Kasa when someone has paid or cancelled.

Do these steps in **test mode** first (the toggle at the top of the Stripe dashboard), try a payment with Stripe's test card `4242 4242 4242 4242`, then repeat them in live mode.

## 1. Create your Stripe account (about 10 minutes)

1. Sign up at <https://dashboard.stripe.com/register>.
2. Complete **Activate payments**. Stripe asks whether you're an individual / sole trader or a company, for your address, date of birth and the bank account payouts go to, and for some identity checks. Only you can do this.
3. Under **Settings → Business → Public details**, set the business name customers see, e.g. "Kasa", and a support email.

## 2. Create the product and price

1. Go to **Product catalogue → Add product**.
2. Set **Name** to `Kasa Premium`.
3. Set **Pricing** to *Recurring*, **£2.99**, *Monthly*.
4. For **Tax behaviour**: if you're not VAT-registered, leave it. If you are, choose *Inclusive*, so £2.99 includes VAT.

## 3. Create the payment link

1. Go to **Payment Links → New** and choose Kasa Premium.
2. Under **After payment**, choose *Don't show confirmation page → redirect to your website* and enter your app address followed by `#premium-thanks`, for example `https://filip-01s.github.io/claude-test/#premium-thanks`.
3. Under **Options**, turn on *Require customers to accept your terms of service* if offered, and link to your app's terms (`…/#terms`).
4. Create the link and copy it. It starts `https://buy.stripe.com/`.

## 4. Turn on the customer portal (how people cancel)

1. Go to **Settings → Billing → Customer portal**.
2. Allow customers to **cancel subscriptions**, set to *at end of billing period*, and to **update payment methods**.
3. Turn on the **login link** and copy it. It starts `https://billing.stripe.com/p/login/`.

## 5. Deploy the webhook (Supabase)

The webhook is `supabase/functions/stripe-webhook/index.ts`.

1. In Supabase, go to **Edge Functions → Deploy a new function → Via editor**.
2. Name it `stripe-webhook`, paste in the whole file, and deploy.
3. Open the function's **Details** and turn **Verify JWT** *off*. Stripe can't sign in to Supabase; the code checks Stripe's own signature instead.
4. Copy the function URL, e.g. `https://<project>.supabase.co/functions/v1/stripe-webhook`.

## 6. Connect Stripe to the webhook

1. In Stripe, go to **Developers → Webhooks → Add endpoint** and paste the function URL.
2. Under **Events**, choose `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.paid`.
3. After saving, reveal the **Signing secret** (`whsec_…`).
4. In Stripe, go to **Developers → API keys → Create restricted key** and give it **Subscriptions: Read**. Copy it (`rk_…`).

## 7. Add the two secrets to Supabase

In Supabase, go to **Edge Functions → Secrets** and add:

| Name | Value |
|---|---|
| `STRIPE_SECRET_KEY` | the restricted key (`rk_…`) |
| `STRIPE_WEBHOOK_SECRET` | the signing secret (`whsec_…`) |

These live only in Supabase. Never put them in the app, in GitHub or in a chat.

## 8. Switch it on in Kasa

1. Run `supabase/migrations/005_premium.sql` in the Supabase SQL editor, if you haven't already.
2. In Kasa, go to **Admin → Premium**:
   - paste the **payment link** and the **customer portal link**;
   - tick which features are Premium;
   - check the price text;
   - turn **Paywall** on.
3. Use **Admins always have Premium** to choose whether you keep everything. Turn it off to see Kasa as a free user would.

## 9. Test

1. With Stripe in test mode, sign in as a non-admin test account and tap **Unlock with Premium**. Pay with `4242 4242 4242 4242`, any future date and any CVC.
2. You'll be sent back to Kasa, and Premium switches on within a few seconds.
3. In **Settings → Premium → Manage or cancel subscription**, cancel. Premium stays until the end of the paid month.
4. If it doesn't switch on, look at **Stripe → Developers → Webhooks → your endpoint → Event deliveries**, and at **Supabase → Edge Functions → stripe-webhook → Logs**.

## Before taking real money

See `docs/launch-checklist.md`:
- pay the ICO data protection fee;
- register with HMRC as a sole trader or company;
- get a solicitor to review the terms;
- keep sales records (Stripe's reports cover this).

VAT is only due once your turnover passes £90,000.
