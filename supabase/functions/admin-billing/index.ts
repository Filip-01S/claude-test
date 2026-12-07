// Kasa – admin billing (Supabase Edge Function, Deno).
//
// Lets an admin (signed in with two-factor) look after one subscriber's Stripe billing from
// Admin → Accounts, without opening the Stripe dashboard:
//   { action: 'details', target }              → subscription status, renewal date, last 12 invoices
//   { action: 'refund', target, invoice }      → refunds that invoice's payment in full
//   { action: 'cancel', target, now?: boolean }→ cancels at the end of the period (or straight away)
//   { action: 'resume', target }               → undoes a cancel that hasn't happened yet
// Only billing is read here – never anyone's entries. Every refund and cancel is written to the
// admin log.
//
// Deploy with "Verify JWT" ON (the default).
//
// Secrets (Supabase → Edge Functions → Secrets), never in the app or this repo:
//   STRIPE_SECRET_KEY – the same restricted key as stripe-billing, with these extra permissions:
//                       Invoices read, Charges & Refunds write, Subscriptions write
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import Stripe from 'npm:stripe@23.2.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { httpClient: Stripe.createFetchHttpClient() });
const env = (k: string) => Deno.env.get(k) ?? '';
const service = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const APP_URL = env('APP_URL') || 'https://filip-01s.github.io/claude-test/';
const ALLOWED_ORIGIN = new URL(APP_URL).origin;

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
  const reqOrigin = req.headers.get('Origin') ?? '';
  const origin = reqOrigin === ALLOWED_ORIGIN || /^http:\/\/localhost:\d+$/.test(reqOrigin) ? reqOrigin : ALLOWED_ORIGIN;
  if (req.method === 'OPTIONS') return reply('ok', 200, origin);
  if (req.method !== 'POST') return reply({ error: 'method' }, 405, origin);

  // Is the caller an admin who used their second factor this session? is_admin() reads the
  // caller's own token, so ask the database as them.
  const authHeader = req.headers.get('Authorization') ?? '';
  const asCaller = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: who } = await asCaller.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (!who?.user) return reply({ error: 'signin' }, 401, origin);
  const { data: isAdmin } = await asCaller.rpc('is_admin');
  if (isAdmin !== true) return reply({ error: 'not_admin' }, 403, origin);

  let action = '', target = '', invoice = '', now = false;
  try {
    const body = await req.json();
    action = String(body?.action ?? '');
    target = String(body?.target ?? '');
    invoice = String(body?.invoice ?? '');
    now = body?.now === true;
  } catch {
    return reply({ error: 'bad_request' }, 400, origin);
  }
  if (!/^[0-9a-f-]{36}$/.test(target)) return reply({ error: 'bad_request' }, 400, origin);

  const { data: p } = await service
    .from('profiles')
    .select('id, email, stripe_customer_id, stripe_subscription_id')
    .eq('id', target)
    .maybeSingle();
  if (!p) return reply({ error: 'not_found' }, 404, origin);
  const customer = p.stripe_customer_id as string | null;
  if (!customer) return reply({ customer: null, subscription: null, invoices: [] }, 200, origin);

  const log = (what: string, detail: string) =>
    service.from('admin_audit').insert({
      actor: who.user!.id,
      actor_email: who.user!.email ?? null,
      action: what,
      target,
      target_email: p.email ?? null,
      detail,
    });

  try {
    if (action === 'details') {
      const [subs, inv] = await Promise.all([
        stripe.subscriptions.list({ customer, status: 'all', limit: 3 }),
        stripe.invoices.list({ customer, limit: 12 }),
      ]);
      const s = subs.data.find((x) => x.id === p.stripe_subscription_id) ?? subs.data[0] ?? null;
      const item = s?.items.data[0];
      return reply(
        {
          customer,
          subscription: s && {
            id: s.id,
            status: s.status,
            cancel_at_period_end: s.cancel_at_period_end,
            cancel_at: s.cancel_at,
            period_end: item?.current_period_end ?? null,
            amount: item?.price.unit_amount ?? null,
            currency: item?.price.currency ?? 'gbp',
            interval: item?.price.recurring?.interval ?? null,
          },
          invoices: inv.data.map((i) => ({
            id: i.id,
            number: i.number,
            created: i.created,
            amount_paid: i.amount_paid,
            total: i.total,
            currency: i.currency,
            status: i.status,
            url: i.hosted_invoice_url ?? null,
          })),
        },
        200,
        origin,
      );
    }

    if (action === 'refund') {
      if (!/^in_[A-Za-z0-9]+$/.test(invoice)) return reply({ error: 'bad_request' }, 400, origin);
      const inv = await stripe.invoices.retrieve(invoice);
      // Only this subscriber's own invoices.
      if (inv.customer !== customer) return reply({ error: 'not_found' }, 404, origin);
      if (!(inv.amount_paid > 0)) return reply({ error: 'nothing_paid' }, 409, origin);
      const pays = await stripe.invoicePayments.list({ invoice, status: 'paid', limit: 5 });
      const pay = pays.data[0]?.payment;
      const pi = typeof pay?.payment_intent === 'string' ? pay.payment_intent : pay?.payment_intent?.id;
      const ch = typeof pay?.charge === 'string' ? pay.charge : pay?.charge?.id;
      if (!pi && !ch) return reply({ error: 'nothing_paid' }, 409, origin);
      try {
        const r = await stripe.refunds.create(
          { ...(pi ? { payment_intent: pi } : { charge: ch }), reason: 'requested_by_customer', metadata: { kasa_admin: who.user.id } },
          { idempotencyKey: `kasa-refund-${invoice}` },
        );
        await log('stripe_refund', `${inv.number ?? invoice}: ${(r.amount / 100).toFixed(2)} ${r.currency.toUpperCase()}`);
        return reply({ ok: true, amount: r.amount, currency: r.currency }, 200, origin);
      } catch (e) {
        if ((e as { code?: string }).code === 'charge_already_refunded') return reply({ error: 'already_refunded' }, 409, origin);
        throw e;
      }
    }

    if (action === 'cancel' || action === 'resume') {
      const sub = p.stripe_subscription_id as string | null;
      if (!sub) return reply({ error: 'no_subscription' }, 404, origin);
      const s = await stripe.subscriptions.retrieve(sub);
      if (s.customer !== customer) return reply({ error: 'not_found' }, 404, origin);
      if (action === 'resume') {
        await stripe.subscriptions.update(sub, { cancel_at_period_end: false });
        await log('stripe_resume', sub);
      } else if (now) {
        // The webhook sees the cancellation and ends Premium.
        await stripe.subscriptions.cancel(sub);
        await log('stripe_cancel', `${sub} (now)`);
      } else {
        await stripe.subscriptions.update(sub, { cancel_at_period_end: true });
        await log('stripe_cancel', `${sub} (end of period)`);
      }
      return reply({ ok: true }, 200, origin);
    }

    return reply({ error: 'bad_action' }, 400, origin);
  } catch (e) {
    console.error('Admin billing failed', (e as Error).message);
    const perm = /permission|restricted/i.test((e as Error).message);
    return reply({ error: perm ? 'key_permissions' : 'stripe' }, 502, origin);
  }
});
