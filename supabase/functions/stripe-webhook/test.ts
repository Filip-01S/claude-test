// Run: deno run -A supabase/functions/stripe-webhook/test.ts
// Fakes Stripe's API and Supabase's REST API, signs events like Stripe does, and
// checks the profile updates the webhook makes.
import Stripe from 'npm:stripe@17.7.0';

const SECRET = 'whsec_test_secret';
Deno.env.set('STRIPE_SECRET_KEY', 'sk_test_fake');
Deno.env.set('STRIPE_WEBHOOK_SECRET', SECRET);
Deno.env.set('SUPABASE_URL', 'https://db.test');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-role-fake');

const now = Math.floor(Date.now() / 1000);
const sub = { id: 'sub_1', object: 'subscription', customer: 'cus_1', status: 'active', cancel_at_period_end: false, current_period_end: now + 30 * 86400, items: { data: [] } };
const patches: { filter: string; body: Record<string, unknown> }[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith('https://api.stripe.com/v1/subscriptions/sub_1')) return new Response(JSON.stringify(sub), { headers: { 'Content-Type': 'application/json' } });
  if (url.startsWith('https://db.test/rest/v1/profiles')) {
    const body = JSON.parse(String(init?.body ?? (input instanceof Request ? await input.text() : '{}')));
    patches.push({ filter: new URL(url).search, body });
    return new Response(null, { status: 204, headers: { 'Content-Range': '0-0/1' } });
  }
  return realFetch(input, init);
};

let handler: (r: Request) => Promise<Response> = () => Promise.reject(new Error('no handler'));
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: typeof handler) => (handler = h);
await import('./index.ts');

const stripe = new Stripe('sk_test_fake');
async function send(event: Record<string, unknown>, secret = SECRET) {
  const payload = JSON.stringify(event);
  const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
  return handler(new Request('https://fn.test', { method: 'POST', body: payload, headers: { 'Stripe-Signature': header } }));
}
const check = (c: boolean, m: string) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (!c) Deno.exit(1);
};

const USER = '11111111-2222-3333-4444-555555555555';
let r = await send({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_1', object: 'checkout.session', mode: 'subscription', subscription: 'sub_1', client_reference_id: USER } } });
check(r.status === 200, 'checkout completed accepted');
check(patches.length === 1 && patches[0].filter.includes(`id=eq.${USER}`), 'updates the paying account');
check(patches[0].body.premium_source === 'stripe' && patches[0].body.stripe_status === 'active', 'marked premium via Stripe');
check(Math.abs(Date.parse(String(patches[0].body.premium_until)) / 1000 - (now + 30 * 86400)) < 5, 'premium until the end of the paid period');

// The webhook asks Stripe for the subscription again, which now says it's cancelled.
sub.status = 'canceled';
r = await send({ id: 'evt_2', type: 'customer.subscription.deleted', data: { object: sub } });
sub.status = 'active';
check(r.status === 200 && patches[1].filter.includes('stripe_subscription_id=eq.sub_1'), 'cancellation finds the account by subscription');
check(Date.parse(String(patches[1].body.premium_until)) <= Date.now() + 1000, 'cancelled subscription ends premium');

r = await send({ id: 'evt_3', type: 'customer.subscription.updated', data: { object: { ...sub, cancel_at_period_end: true } } });
check(Math.abs(Date.parse(String(patches[2].body.premium_until)) / 1000 - (now + 30 * 86400)) < 5, 'cancel at period end keeps access until then');

r = await send({ id: 'evt_4', type: 'customer.subscription.updated', data: { object: sub } }, 'whsec_wrong');
check(r.status === 400 && patches.length === 3, 'forged event (wrong signature) is rejected and changes nothing');

r = await send({ id: 'evt_5', type: 'checkout.session.completed', data: { object: { id: 'cs_2', mode: 'subscription', subscription: 'sub_1', client_reference_id: 'not-a-uuid' } } });
// A bad id is never used: the account is found by its subscription instead.
check(r.status === 200 && !patches.some((p) => p.filter.includes('not-a-uuid')) && patches.slice(3).every((p) => p.filter.includes('stripe_subscription_id=eq.sub_1')), 'checkout with a bad account id only updates the subscription\'s own account');
console.log('All webhook tests passed.');
