// Kasa – Stripe billing (Supabase Edge Function, Deno).
//
// Called from the app by a signed-in user. Two actions:
//   { action: 'checkout', plan: 'plus' | 'pro', interval: 'month' | 'year' }
//                          → a Stripe-hosted Checkout page for that plan (one Stripe customer per
//                            Kasa account). Someone already subscribed to a different plan gets
//                            the customer portal's "confirm this change" page instead.
//   { action: 'portal' }   → that user's own Stripe customer portal (cancel, change card,
//                             invoices), already signed in – no email link needed
//   { action: 'gift', plan, months: 1 | 3 | 12 }
//                          → a one-off Checkout payment for a gift code (migration 015); the
//                            webhook makes the code once Stripe confirms the payment
// It returns { url } and the app sends the person there.
//
// Deploy with "Verify JWT" ON (the default): only signed-in Kasa users can call it.
//
// Settings live only in Supabase (Edge Functions → Secrets), never in the app or this repo:
//   STRIPE_SECRET_KEY           – restricted key: Customers write, Checkout Sessions write,
//                                 Customer portal write, Subscriptions read
//   STRIPE_PRICE_ID             – optional: the Plus monthly price (price_…), used when Admin → Premium
//                                 has no price id for it. Every other price id is set in Admin → Premium.
//   STRIPE_PORTAL_CONFIGURATION – optional portal configuration (bpc_…)
//   APP_URL                     – optional, defaults to https://filip-01s.github.io/claude-test/
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import Stripe from 'npm:stripe@23.2.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { httpClient: Stripe.createFetchHttpClient() });
const env = (k: string) => Deno.env.get(k) ?? '';
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const APP_URL = env('APP_URL') || 'https://filip-01s.github.io/claude-test/';
const ALLOWED_ORIGIN = new URL(APP_URL).origin;
// Subscriptions in these states already give Premium – don't sell a second one.
const LIVE = new Set(['active', 'trialing', 'past_due', 'unpaid', 'incomplete']);

function reply(body: unknown, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    },
  });
}

Deno.serve(async (req) => {
  // Local development (vite on localhost) may call it too.
  const reqOrigin = req.headers.get('Origin') ?? '';
  const origin = reqOrigin === ALLOWED_ORIGIN || /^http:\/\/localhost:\d+$/.test(reqOrigin) ? reqOrigin : ALLOWED_ORIGIN;
  if (req.method === 'OPTIONS') return reply('ok', 200, origin);
  if (req.method !== 'POST') return reply({ error: 'method' }, 405, origin);

  // Who is asking? (Supabase has already checked the token's signature.)
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = await admin.auth.getUser(jwt);
  const user = auth?.user;
  if (!user) return reply({ error: 'signin' }, 401, origin);

  let action = '';
  let lang = 'en';
  let plan: 'plus' | 'pro' = 'plus';
  let interval: 'month' | 'year' = 'month';
  let months = 1;
  try {
    const body = await req.json();
    action = String(body?.action ?? '');
    lang = body?.lang === 'pl' ? 'pl' : 'en';
    plan = body?.plan === 'pro' ? 'pro' : 'plus';
    interval = body?.interval === 'year' ? 'year' : 'month';
    months = [1, 3, 12].includes(Number(body?.months)) ? Number(body.months) : 1;
  } catch {
    return reply({ error: 'bad_request' }, 400, origin);
  }

  const { data: profile, error } = await admin
    .from('profiles')
    .select('id, email, approved, rejected, stripe_customer_id, stripe_subscription_id, stripe_status')
    .eq('id', user.id)
    .maybeSingle();
  if (error || !profile) return reply({ error: 'profile' }, 404, origin);
  if (!profile.approved || profile.rejected) return reply({ error: 'not_approved' }, 403, origin);

  try {
    if (action === 'portal') {
      if (!profile.stripe_customer_id) return reply({ error: 'no_customer' }, 404, origin);
      const session = await stripe.billingPortal.sessions.create({
        customer: profile.stripe_customer_id,
        return_url: `${APP_URL}#settings`,
        locale: lang === 'pl' ? 'pl' : 'en-GB',
        ...(env('STRIPE_PORTAL_CONFIGURATION') ? { configuration: env('STRIPE_PORTAL_CONFIGURATION') } : {}),
      });
      return reply({ url: session.url }, 200, origin);
    }

    if (action === 'checkout') {
      // Prices and the trial come from Admin → Premium (app_settings).
      const { data: cfg } = await admin.from('app_settings').select('*').eq('id', 1).maybeSingle();
      const p = (cfg?.plans ?? {})[plan] ?? {};
      if (plan === 'pro' && p.enabled === false) return reply({ error: 'not_configured' }, 503, origin);
      const price: string = (interval === 'year' ? p.yearly_price : p.monthly_price) || (plan === 'plus' && interval === 'month' ? env('STRIPE_PRICE_ID') : '');
      if (!price) return reply({ error: 'not_configured' }, 503, origin);

      // One Stripe customer per Kasa account, created on first purchase.
      let customer = profile.stripe_customer_id as string | null;
      let firstTime = true;
      if (customer) {
        const subs = await stripe.subscriptions.list({ customer, status: 'all', limit: 10 });
        firstTime = subs.data.length === 0;
        const live = subs.data.find((s) => LIVE.has(s.status));
        if (live) {
          const item = live.items.data[0];
          if (!item || item.price.id === price || live.status !== 'active') return reply({ error: 'already_subscribed' }, 409, origin);
          // A different plan or billing period: Stripe's portal shows the change, with any
          // credit for the unused part, and asks the person to confirm.
          const portal = {
            customer,
            return_url: `${APP_URL}#premium-thanks`,
            locale: (lang === 'pl' ? 'pl' : 'en-GB') as Stripe.BillingPortal.SessionCreateParams.Locale,
            ...(env('STRIPE_PORTAL_CONFIGURATION') ? { configuration: env('STRIPE_PORTAL_CONFIGURATION') } : {}),
          };
          try {
            const session = await stripe.billingPortal.sessions.create({
              ...portal,
              flow_data: {
                type: 'subscription_update_confirm',
                subscription_update_confirm: { subscription: live.id, items: [{ id: item.id, price, quantity: 1 }] },
                after_completion: { type: 'redirect', redirect: { return_url: `${APP_URL}#premium-thanks` } },
              },
            });
            return reply({ url: session.url, change: true }, 200, origin);
          } catch (e) {
            // The portal isn't set up to switch to this price: open it normally instead.
            console.warn('Plan change flow unavailable', (e as Error).message);
            const session = await stripe.billingPortal.sessions.create(portal);
            return reply({ url: session.url, change: true }, 200, origin);
          }
        }
      } else {
        const c = await stripe.customers.create(
          { email: profile.email ?? user.email ?? undefined, metadata: { kasa_user_id: user.id } },
          { idempotencyKey: `kasa-customer-${user.id}` },
        );
        customer = c.id;
        const { error: e } = await admin.from('profiles').update({ stripe_customer_id: customer }).eq('id', user.id);
        if (e) throw e;
      }

      const trial = Math.max(0, Math.min(60, Number(cfg?.trial_days) || 0));
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        client_reference_id: user.id,
        line_items: [{ price, quantity: 1 }],
        subscription_data: {
          metadata: { kasa_user_id: user.id, kasa_tier: plan },
          billing_mode: { type: 'flexible' },
          // Free trial for first-time subscribers only.
          ...(trial && firstTime ? { trial_period_days: trial } : {}),
        },
        // "Add promotion code" on the payment page (codes are made in Stripe → Coupons).
        ...(cfg?.promo_codes ? { allow_promotion_codes: true } : {}),
        locale: lang === 'pl' ? 'pl' : 'en-GB',
        success_url: `${APP_URL}#premium-thanks`,
        cancel_url: `${APP_URL}#settings`,
      });
      return reply({ url: session.url }, 200, origin);
    }

    if (action === 'gift') {
      const { data: cfg } = await admin.from('app_settings').select('*').eq('id', 1).maybeSingle();
      if (!cfg || cfg.gifts_enabled === false || cfg.gifts_enabled === undefined) return reply({ error: 'not_configured' }, 503, origin);
      const p = (cfg.plans ?? {})[plan] ?? {};
      if (plan === 'pro' && p.enabled === false) return reply({ error: 'not_configured' }, 503, origin);
      // 12 months costs the yearly price; otherwise the monthly price × months.
      const pounds = months === 12 && Number(p.yearly_amount) > 0 ? Number(p.yearly_amount) : Number(p.monthly_amount) * months;
      const pence = Math.round(pounds * 100);
      if (!(pence >= 30)) return reply({ error: 'not_configured' }, 503, origin);
      const name = `Kasa ${p.name ?? (plan === 'pro' ? 'Pro' : 'Plus')} – ${months === 1 ? (lang === 'pl' ? '1 miesiąc' : '1 month') : months === 12 ? (lang === 'pl' ? '12 miesięcy' : '12 months') : lang === 'pl' ? `${months} miesiące` : `${months} months`}`;
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        ...(profile.stripe_customer_id ? { customer: profile.stripe_customer_id } : { customer_email: profile.email ?? user.email ?? undefined }),
        client_reference_id: user.id,
        line_items: [{ quantity: 1, price_data: { currency: 'gbp', unit_amount: pence, product_data: { name, description: lang === 'pl' ? 'Kod prezentowy do Kasa' : 'A gift code for Kasa' } } }],
        metadata: { kasa_gift: '1', kasa_user_id: user.id, kasa_tier: plan, kasa_months: String(months) },
        ...(cfg.promo_codes ? { allow_promotion_codes: true } : {}),
        locale: lang === 'pl' ? 'pl' : 'en-GB',
        success_url: `${APP_URL}#gift-thanks`,
        cancel_url: `${APP_URL}#settings`,
      });
      return reply({ url: session.url }, 200, origin);
    }

    return reply({ error: 'bad_action' }, 400, origin);
  } catch (e) {
    console.error('Stripe billing failed', (e as Error).message);
    return reply({ error: 'stripe' }, 502, origin);
  }
});
