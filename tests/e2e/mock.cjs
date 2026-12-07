// A realistic stand-in for Supabase (REST + auth + two-factor) for the Playwright tests.
// The app must be built with VITE_SUPABASE_URL set to the same address (see scripts/test-e2e.sh).
const SUPA = process.env.TEST_SUPABASE_URL || 'https://kasa-test.supabase.co';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** A JWT-shaped access token (unsigned – the app only reads it, e.g. for the two-factor level). */
const jwt = (aal, sub = 'u1') => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, aal, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400, amr: [{ method: aal === 'aal2' ? 'totp' : 'password', timestamp: 1 }] })}.sig`;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const d = (off) => { const x = new Date(); x.setDate(x.getDate() + off); return iso(x); };
const m = (mo, day) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - mo); x.setDate(day); return iso(x); };
function sampleDb() {
  const cats = [['Groceries','🛒'],['Eating out','🍔'],['Transport','🚆'],['Fuel','⛽'],['Bills','🧾'],['Shopping','🛍️'],['Subscriptions','📺'],['Going out','🎉'],['Health','💊'],['Gifts','🎁'],['Other','📦']].map(([name,emoji],i)=>({id:'c'+i,name,emoji,sort_order:i,created_at:'2026-01-01'}));
  const srcs = ['Salary','Freelance','Limited company','Other'].map((name,i)=>({id:'s'+i,name,sort_order:i,created_at:'2026-01-01'}));
  let id=0; const exp=[], inc=[];
  const spend=[[0,'c0',42.18,'Tesco'],[0,'c1',8.5,'Lunch'],[1,'c3',55,'Shell'],[2,'c6',10.99,'Spotify'],[3,'c5',34.99,'Trainers'],[5,'c7',27.4,'Pub'],[6,'c0',23.6,''],[8,'c2',14.2,'Train'],[10,'c8',6.5,''],[12,'c8',24.99,'PureGym']];
  for (let mo=0; mo<6; mo++) for (const [off,c,a,n] of spend) exp.push({id:'e'+(++id),amount:(n==='Spotify'||n==='PureGym')?a:+(a*(1+mo*0.07)).toFixed(2),category_id:c,date:mo===0?d(-off):m(mo,3+off),note:n||null,created_at:'x'});
  for (let mo=0; mo<6; mo++) { inc.push({id:'i'+(++id),amount:1150,source_id:'s0',date:mo===0?d(-1):m(mo,28),note:null,created_at:'x'}); if (mo%2===0) inc.push({id:'i'+(++id),amount:420,source_id:'s2',date:mo===0?d(-4):m(mo,15),note:'Dividend',created_at:'x'}); }
  return { categories: cats, income_sources: srcs, income: inc, expenses: exp,
    bills: [{id:'b1',name:'Car insurance',amount:84.3,frequency:'monthly',next_due:d(3),category_id:'c4',note:null}],
    savings_goals: [{id:'g1',name:'Car fund',target_amount:3000,saved_amount:1240,target_date:d(240),created_at:'2026-01-01'}],
    messages: [],
    invoices: [],
    ious: [],
    app_settings: [{ id: 1, paywall_enabled: false, admin_bypass: true, premium_features: ['forecast', 'debt', 'bills_pot', 'price_rises', 'year_review', 'import', 'notifications'], price_label: '£2.99/month', payment_link: 'https://buy.stripe.com/test_kasa', portal_link: 'https://billing.stripe.com/p/login/test_kasa' }],
    profiles: [{ id: 'u1', email: 'me@example.com', display_name: null, approved: true, rejected: false, is_admin: true, must_set_password: false, requested_via_app: false, created_at: '2026-01-01T00:00:00Z', approved_at: null, terms_version: '2026-12-04', terms_accepted_at: '2026-12-01T00:00:00Z', age_confirmed: true }] };
}
async function mockSupabase(ctx, { db = sampleDb(), meta = {}, profile, adminTools = true, mfa = null } = {}) {
  // mfa: null (none), { verified: false } (set up, needs code this session) or { verified: true } (code entered)
  if (adminTools && !db.admin_audit) db.admin_audit = [];
  const log = (action, target) => { if (db.admin_audit) db.admin_audit.unshift({ id: db.admin_audit.length + 1, at: new Date().toISOString(), actor_email: 'me@example.com', action, target_email: db.profiles.find((x) => x.id === target)?.email ?? null }); };
  if (profile) db.profiles = [{ ...db.profiles[0], ...profile }, ...db.profiles.slice(1)];
  const rpcCalls = []; const signups = [];
  const now = Math.floor(Date.now() / 1000);
  const factors = mfa ? [{ id: 'f1', factor_type: 'totp', status: 'verified', friendly_name: 'Kasa', created_at: '2026-01-01', updated_at: '2026-01-01' }] : [];
  const session = { access_token: jwt(mfa?.verified ? 'aal2' : 'aal1'), token_type: 'bearer', expires_in: 3600, expires_at: now + 86400, refresh_token: 'r', user: { id: 'u1', email: 'me@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: meta, factors } };
  const mfaCalls = [];
  await ctx.addInitScript((s) => { localStorage.setItem('pocket-ledger-auth', JSON.stringify(s)); localStorage.setItem('storage-notice-ok', '1'); localStorage.setItem('seen-site', '1'); if (!localStorage.getItem('premium-nudge-at')) localStorage.setItem('premium-nudge-at', String(Date.now())); }, session);
  const authPuts = []; let n = 1000; const net = { offline: false };
  await ctx.route(`${SUPA}/auth/v1/signup**`, (r) => { const body = JSON.parse(r.request().postData()); signups.push(body); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'new', email: body.email, user_metadata: body.data, aud: 'authenticated', role: 'authenticated' }) }); });
  // Two-factor endpoints (the server sends the QR as raw SVG; supabase-js adds the data: prefix). The code 123456 is "right"; anything else is wrong.
  await ctx.route(`${SUPA}/auth/v1/factors**`, (r) => {
    const q = r.request(); const u = new URL(q.url()); const body = q.postData() ? JSON.parse(q.postData()) : {};
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    mfaCalls.push(`${q.method()} ${u.pathname.replace('/auth/v1', '')}`);
    if (q.method() === 'POST' && /\/factors$/.test(u.pathname)) {
      session.user.factors.push({ id: 'f-new', factor_type: 'totp', status: 'unverified', friendly_name: body.friendly_name });
      return json({ id: 'f-new', type: 'totp', totp: { qr_code: '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3" fill="#000"/><rect x="6" y="1" width="3" height="3" fill="#000"/><rect x="1" y="6" width="3" height="3" fill="#000"/></svg>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/Kasa' } });
    }
    if (q.method() === 'DELETE') { const id = u.pathname.split('/').pop(); session.user.factors = session.user.factors.filter((f) => f.id !== id); return json({ id }); }
    if (u.pathname.endsWith('/challenge')) return json({ id: 'ch1', type: 'totp', expires_at: now + 300 });
    if (u.pathname.endsWith('/verify')) {
      if (body.code !== '123456') return json({ code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered', message: 'Invalid TOTP code entered' }, 422);
      const id = u.pathname.split('/')[4];
      session.user.factors = session.user.factors.map((f) => (f.id === id ? { ...f, status: 'verified' } : f));
      session.access_token = jwt('aal2');
      return json({ access_token: session.access_token, token_type: 'bearer', expires_in: 3600, expires_at: now + 86400, refresh_token: 'r2', user: session.user });
    }
    return json({});
  });
  await ctx.route(`${SUPA}/auth/v1/**`, (r) => { const q = r.request(); if (q.url().includes('/signup') || q.url().includes('/factors')) return r.fallback(); if (q.method() === 'PUT') { const data = JSON.parse(q.postData()).data; authPuts.push(data); session.user.user_metadata = { ...session.user.user_metadata, ...data }; } r.fulfill({ status: 200, contentType: 'application/json', body: q.url().includes('/logout') ? '{}' : JSON.stringify(session.user) }); });
  // stripe-billing Edge Function: set billing.reply to change its answer.
  const billing = { calls: [], reply: (action) => ({ status: 200, body: { url: action === 'portal' ? 'https://billing.stripe.com/p/session/test_kasa' : 'https://checkout.stripe.com/c/pay/test_kasa' } }) };
  await ctx.route(`${SUPA}/functions/v1/stripe-billing`, (r) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors, body: 'ok' });
    const body = JSON.parse(r.request().postData() || '{}');
    billing.calls.push({ ...body, auth: r.request().headers().authorization });
    const out = billing.reply(body.action);
    r.fulfill({ status: out.status, headers: cors, contentType: 'application/json', body: JSON.stringify(out.body) });
  });
  // admin-billing Edge Function: a subscriber's Stripe details; refund / cancel / resume.
  const adminBilling = { calls: [], sub: { id: 'sub_1', status: 'active', cancel_at_period_end: false, cancel_at: null, period_end: Math.floor(Date.now() / 1000) + 30 * 86400, amount: 5999, currency: 'gbp', interval: 'year' } };
  await ctx.route(`${SUPA}/functions/v1/admin-billing`, (r) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors, body: 'ok' });
    const body = JSON.parse(r.request().postData() || '{}');
    adminBilling.calls.push(body);
    const sub = adminBilling.sub;
    if (body.action === 'cancel') { if (body.now) sub.status = 'canceled'; else sub.cancel_at_period_end = true; }
    if (body.action === 'resume') sub.cancel_at_period_end = false;
    const out = body.action === 'details'
      ? { customer: 'cus_1', subscription: sub, invoices: [{ id: 'in_1', number: 'K-0001', created: Math.floor(Date.now() / 1000) - 86400, amount_paid: 5999, total: 5999, currency: 'gbp', status: 'paid', url: 'https://invoice.stripe.com/i/test' }] }
      : body.action === 'refund' ? { ok: true, amount: 5999, currency: 'gbp' } : { ok: true };
    r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(out) });
  });
  // Storage (receipt photos): files kept in memory, keyed by "bucket/path".
  // supabase-js sends Blobs as multipart form data: keep just the file part.
  const fileOf = (buf, type) => {
    const m = /boundary=(.+)$/.exec(type);
    if (!m) return buf;
    const parts = buf.toString('latin1').split('--' + m[1]);
    const file = parts.find((x) => /filename=|Content-Type: (image|application\/octet)/i.test(x)) || '';
    const at = file.indexOf('\r\n\r\n');
    return Buffer.from(file.slice(at + 4, file.lastIndexOf('\r\n')), 'latin1');
  };
  const storage = new Map();
  await ctx.route(`${SUPA}/storage/v1/**`, async (route) => {
    const req = route.request(); const u = new URL(req.url()); const p = decodeURIComponent(u.pathname.replace(/^.*\/storage\/v1\//, ''));
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    const json = (b, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors, body: '' });
    if (req.method() === 'POST' && p.startsWith('object/list/')) {
      const bucket = p.slice('object/list/'.length); const { prefix } = JSON.parse(req.postData() || '{}');
      return json([...storage.keys()].filter((k) => k.startsWith(`${bucket}/${prefix}/`)).map((k) => ({ name: k.split('/').pop(), id: k })));
    }
    if (req.method() === 'POST' || req.method() === 'PUT') { const key = p.replace(/^object\//, ''); storage.set(key, { body: fileOf(req.postDataBuffer(), req.headers()['content-type'] || '') }); return json({ Key: key, Id: key }); }
    if (req.method() === 'DELETE') { const bucket = p.replace(/^object\//, ''); const { prefixes } = JSON.parse(req.postData() || '{}'); for (const x of prefixes) storage.delete(`${bucket}/${x}`); return json(prefixes.map((name) => ({ name }))); }
    if (req.method() === 'GET') { const key = p.replace(/^object\/(authenticated\/)?/, ''); const f = storage.get(key); return f ? route.fulfill({ status: 200, headers: cors, contentType: 'image/jpeg', body: f.body }) : json({ error: 'not_found', message: 'Object not found', statusCode: '404' }, 400); }
    return json({}, 405);
  });
  await ctx.route(`${SUPA}/rest/v1/**`, async (route) => {
    if (net.offline) return route.abort('internetdisconnected');
    const req = route.request(); const url = new URL(req.url()); const table = url.pathname.split('/').pop();
    if (url.pathname.includes('/rpc/')) {
      const args = req.postData() ? JSON.parse(req.postData()) : {}; rpcCalls.push({ fn: table, args });
      // Household (migration 014)
      const ok = (v) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
      if (table === 'my_household_plan') return ok(db.household_plan ?? null);
      // Invites and gifts (migration 015)
      if (table === 'my_referral_code') return ok('MYC0DE23');
      if (table === 'claim_referral') return ok(true);
      if (table === 'signups_open') return ok(!!db.app_settings?.[0]?.open_signups);
      if (table === 'admin_set_open_signups') { db.app_settings[0].open_signups = args.open; let n = 0; if (args.open) for (const p of db.profiles) if (!p.approved && !p.rejected) { p.approved = true; n++; } return ok(n); }
      if (table === 'admin_set_growth') { Object.assign(db.app_settings[0], { referral_days: args.days, gifts_enabled: args.gifts }); return ok(null); }
      if (table === 'redeem_gift') {
        const g = (db.gifts || []).find((x) => x.code === args.gift_code.replace(/\W/g, '').toUpperCase() && !x.redeemed_at);
        if (!g) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'P0001', message: "That gift code isn't valid or has already been used" }) });
        Object.assign(g, { redeemed_at: new Date().toISOString(), redeemed_by: 'u1' });
        Object.assign(db.profiles[0], { premium_source: 'gift', premium_tier: g.tier, premium_until: new Date(Date.now() + g.months * 30 * 864e5).toISOString() });
        return ok({ tier: g.tier, months: g.months });
      }
      if (table === 'household_create') { db.households.push({ id: 'h1', name: args.hh_name, created_at: new Date().toISOString() }); db.household_members.push({ user_id: 'u1', household_id: 'h1', name: args.my_name, role: 'owner', joined_at: new Date().toISOString() }); return ok('h1'); }
      if (table === 'household_invite') { db.household_invites = [{ code: 'NEWC0DE234', household_id: 'h1', expires_at: new Date(Date.now() + 7 * 864e5).toISOString() }]; return ok('NEWC0DE234'); }
      if (table === 'household_join') {
        const inv = db.household_invites.find((i) => i.code === args.invite.replace(/\W/g, '').toUpperCase());
        if (!inv) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'P0001', message: "That invite code isn't valid or has expired" }) });
        db.household_members.push({ user_id: 'u1', household_id: inv.household_id, name: args.my_name, role: 'member', joined_at: new Date().toISOString() });
        db.household_invites = []; return ok(inv.household_id);
      }
      if (table === 'household_leave') { db.household_members = db.household_members.filter((m) => m.user_id !== 'u1'); if (!db.household_members.length) db.households = []; return ok(null); }
      if (table === 'admin_list_users') {
        if (!adminTools) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST202', message: 'Could not find the function public.admin_list_users without parameters in the schema cache' }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(db.profiles.map((p) => ({ provider: 'email', entries: p.id === 'u1' ? db.expenses.length + db.income.length : 3, last_active: '2026-12-01', last_sign_in_at: p.id === 'p1' ? null : new Date(Date.now() - 3600e3).toISOString(), email_confirmed_at: p.requested_via_app && p.id !== 'p1' ? null : '2026-11-01T00:00:00Z', admin_note: null, ...p }))) });
      }
      if (table === 'set_admin') { const p = db.profiles.find((x) => x.id === args.target); if (p) { p.is_admin = args.make; if (args.make) { p.approved = true; p.rejected = false; } } log(args.make ? 'made admin' : 'removed admin', args.target); }
      if (table === 'set_admin_note') { const p = db.profiles.find((x) => x.id === args.target); if (p) p.admin_note = args.note.trim() || null; log('updated note', args.target); }
      if (table === 'delete_account') {
        const p = db.profiles.find((x) => x.id === args.target);
        if (!p || p.email.toLowerCase() !== args.confirm_email.trim().toLowerCase()) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '22023', message: "The email doesn't match that account" }) });
        log('deleted account', args.target); db.profiles = db.profiles.filter((x) => x.id !== args.target);
      }
      if (table === 'set_approval') { log(args.approve ? 'approved' : 'declined or revoked', args.target); const p = db.profiles.find((x) => x.id === args.target); if (p) { p.approved = args.approve; p.rejected = !args.approve; } }
      if (table === 'mark_password_set') db.profiles[0].must_set_password = false;
      if (table === 'admin_update_settings') Object.assign(db.app_settings[0], { paywall_enabled: args.paywall, admin_bypass: args.bypass, premium_features: args.features, price_label: args.price, payment_link: args.pay_link || null, portal_link: args.portal || null });
      if (table === 'admin_set_premium') {
        const p = db.profiles.find((x) => x.id === args.target);
        if (p) {
          if (args.lifetime) Object.assign(p, { premium_source: 'lifetime', premium_until: null });
          else if (args.days) Object.assign(p, { premium_source: 'admin', premium_until: new Date(Date.now() + args.days * 864e5).toISOString() });
          else Object.assign(p, { premium_source: null, premium_until: null, premium_tier: null });
          if (args.tier && (args.lifetime || args.days)) p.premium_tier = args.tier;
        }
      }
      // Plans (migration 011)
      if (table === 'admin_update_premium') {
        const c = args.cfg, s = db.app_settings[0];
        Object.assign(s, {
          paywall_enabled: c.paywall ?? s.paywall_enabled, admin_bypass: c.bypass ?? s.admin_bypass,
          feature_tiers: c.feature_tiers ?? s.feature_tiers, premium_features: Object.keys(c.feature_tiers ?? s.feature_tiers),
          plans: c.plans ?? s.plans, trial_days: c.trial_days ?? s.trial_days, nudge_days: c.nudge_days ?? s.nudge_days,
          promo_codes: c.promo_codes ?? s.promo_codes,
          payment_link: 'pay_link' in c ? c.pay_link || null : s.payment_link, portal_link: 'portal' in c ? c.portal || null : s.portal_link,
        });
      }
      if (table === 'admin_set_disabled_features') db.app_settings[0].disabled_features = args.features;
      if (table === 'admin_set_announcement') db.app_settings[0].announcement = args.body ? { id: Date.now(), text: args.body, text_pl: args.body_pl || null, tone: args.tone, link: args.link || null } : null;
      if (table === 'admin_set_tier') { const p = db.profiles.find((x) => x.id === args.target); if (p) p.premium_tier = args.tier; }
      if (table === 'accept_terms') Object.assign(db.profiles[0], { terms_version: args.version, terms_accepted_at: new Date().toISOString(), age_confirmed: true });
      if (table === 'delete_my_account') {
        if (args.confirm_email.trim().toLowerCase() !== 'me@example.com') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '22023', message: "The email doesn't match your account" }) });
        db.profiles = db.profiles.filter((x) => x.id !== 'u1');
      }
      if (table === 'admin_update_message') {
        const msg = db.messages.find((x) => x.id === args.target);
        if (msg) Object.assign(msg, { status: args.new_status, reply: args.reply_text?.trim() || msg.reply, acknowledged_at: msg.acknowledged_at || new Date().toISOString(), resolved_at: args.new_status === 'resolved' ? new Date().toISOString() : null });
        log('message ' + args.new_status, msg?.user_id);
      }
      if (table === 'require_password_reset') { const p = db.profiles.find((x) => x.id === args.target); if (p) p.must_set_password = true; }
      return route.fulfill({ status: 204, body: '' });
    }
    if (!db[table]) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: `Could not find the table 'public.${table}' in the schema cache` }) });
    // simple eq.* filters
    const filters = [...url.searchParams].filter(([k, v]) => !['select', 'order', 'offset', 'limit'].includes(k) && v.startsWith('eq.'));
    const match = (row) => filters.every(([k, v]) => String(row[k]) === v.slice(3));
    const idEq = url.searchParams.get('id')?.replace('eq.', '');
    const single = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
    const send = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(single && Array.isArray(data) ? data[0] : data) });
    const meth = req.method();
    if (meth === 'HEAD') { const n = db[table].filter(match).length; return route.fulfill({ status: 200, headers: { 'content-range': `*/${n}`, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' }, body: '' }); }
    if (meth === 'GET' && table.startsWith('household')) return send(db.household_members.some((m) => m.user_id === 'u1') ? db[table] : []);
    if (meth === 'GET') return table === 'profiles' || table === 'messages' || table === 'app_settings' ? send(db[table].filter(match)) : send(db[table]);
    if (meth === 'POST') { let body = JSON.parse(req.postData()); if (!Array.isArray(body)) body = [body];
      if ((req.headers()['prefer'] || '').includes('merge-duplicates')) { const out = body.map((b) => { const ex = db[table].find((x) => x.id === b.id); if (ex) return Object.assign(ex, b); const c = { id: `id${++n}`, created_at: new Date().toISOString(), ...b }; db[table].push(c); return c; }); return send(out, 201); }
      if (body.some((b) => b.id && db[table].some((x) => x.id === b.id))) return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: '23505', message: 'duplicate key value violates unique constraint' }) }); const created = body.map((b) => ({ id: `id${++n}`, created_at: new Date().toISOString(), sort_order: 0, note: null, emoji: null, ...(table === 'messages' ? { user_id: 'u1', status: 'open', reply: null, acknowledged_at: null, resolved_at: null } : {}), ...b })); db[table].push(...created); return send(created, 201); }
    if (meth === 'PATCH') { const row = db[table].find((x) => x.id === idEq); Object.assign(row, JSON.parse(req.postData())); return send([row]); }
    if (meth === 'DELETE' && url.searchParams.get('enc') === 'not.is.null') { db[table] = db[table].filter((x) => !x.enc); return send([]); }
    if (meth === 'DELETE') { const gone = idEq === 'not.is.null' ? db[table] : db[table].filter((x) => x.id === idEq); db[table] = idEq === 'not.is.null' ? [] : db[table].filter((x) => x.id !== idEq); return send(gone); }
    return route.fulfill({ status: 405 });
  });
  return { db, session, authPuts, net, rpcCalls, signups, mfaCalls, billing, storage, adminBilling };
}
/** Settings as they are after migration 011: Plus and Pro, monthly and yearly. */
function withPlans(db, extra = {}) {
  Object.assign(db.app_settings[0], {
    plans: {
      plus: { name: 'Plus', monthly_amount: 2.99, yearly_amount: 29.99, monthly_price: 'price_plus_m', yearly_price: 'price_plus_y' },
      pro: { enabled: true, name: 'Pro', monthly_amount: 5.99, yearly_amount: 59.99, monthly_price: 'price_pro_m', yearly_price: 'price_pro_y' },
    },
    feature_tiers: { forecast: 'plus', bills_pot: 'plus', price_rises: 'plus', year_review: 'plus', import: 'plus', notifications: 'plus', month_review: 'plus', uk_dates: 'plus', debt: 'pro', invoices: 'pro', ious: 'pro', tax: 'pro', net_worth: 'pro', themes: 'pro', tax_pack: 'pro', month_report: 'plus', challenges: 'plus', receipts: 'plus' },
    trial_days: 0, nudge_days: 7, promo_codes: false, disabled_features: [], announcement: null,
    ...extra,
  });
  db.app_settings[0].premium_features = Object.keys(db.app_settings[0].feature_tiers);
  return db;
}

module.exports = { mockSupabase, sampleDb, withPlans, d, m, iso, SUPA, jwt };
