// Kasa – Stripe billing (Supabase Edge Function, Deno).
//
// Called from the app by a signed-in user. Two actions:
//   { action: 'checkout' } → a Stripe-hosted Checkout page for Premium (one Stripe
//                             customer per Kasa account; refuses if already subscribed)
//   { action: 'portal' }   → that user's own Stripe customer portal (cancel, change card,
//                             invoices), already signed in – no email link needed
// It returns { url } and the app sends the person there.
//
// Deploy with "Verify JWT" ON (the default): only signed-in Kasa users can call it.
//
// Settings live only in Supabase (Edge Functions → Secrets), never in the app or this repo:
//   STRIPE_SECRET_KEY           – restricted key: Customers write, Checkout Sessions write,
//                                 Customer portal write, Subscriptions read
//   STRIPE_PRICE_ID             – the Premium price (price_…)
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
  try {
    const body = await req.json();
    action = String(body?.action ?? '');
    lang = body?.lang === 'pl' ? 'pl' : 'en';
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
      const price = env('STRIPE_PRICE_ID');
      if (!price) return reply({ error: 'not_configured' }, 503, origin);

      // One Stripe customer per Kasa account, created on first purchase.
      let customer = profile.stripe_customer_id as string | null;
      if (customer) {
        const subs = await stripe.subscriptions.list({ customer, status: 'all', limit: 10 });
        if (subs.data.some((s) => LIVE.has(s.status))) return reply({ error: 'already_subscribed' }, 409, origin);
      } else {
        const c = await stripe.customers.create(
          { email: profile.email ?? user.email ?? undefined, metadata: { kasa_user_id: user.id } },
          { idempotencyKey: `kasa-customer-${user.id}` },
        );
        customer = c.id;
        const { error: e } = await admin.from('profiles').update({ stripe_customer_id: customer }).eq('id', user.id);
        if (e) throw e;
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        client_reference_id: user.id,
        line_items: [{ price, quantity: 1 }],
        subscription_data: { metadata: { kasa_user_id: user.id }, billing_mode: { type: 'flexible' } },
        locale: lang === 'pl' ? 'pl' : 'en-GB',
        success_url: `${APP_URL}#premium-thanks`,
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
