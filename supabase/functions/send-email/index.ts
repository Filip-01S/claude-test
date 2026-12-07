// Kasa – emails through Resend (Supabase Edge Function, Deno).
//
// Called from Admin by an admin signed in with two-factor, right after they:
//   { kind: 'approved', target }  → approve an account: "You're in" email to that person
//   { kind: 'reply', message }    → reply to a message in the inbox: the reply, by email
// The email goes only to the account's own address, and holds no financial data.
// Until RESEND_API_KEY is set it does nothing and answers { skipped: 'not_configured' }.
//
// Deploy with "Verify JWT" ON (the default).
//
// Secrets (Supabase → Edge Functions → Secrets), never in the app or this repo:
//   RESEND_API_KEY – from resend.com → API Keys ("Sending access" is enough)
//   EMAIL_FROM     – e.g. "Kasa <hello@your-domain.co.uk>", on a domain verified in Resend.
//                    Without one, Resend's test sender is used, which only reaches your own address.
//   APP_URL        – optional, defaults to https://filip-01s.github.io/claude-test/
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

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

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function page(lines: string[], button?: { href: string; label: string }) {
  const body = lines.map((l) => `<p style="margin:0 0 14px">${esc(l).replace(/\n/g, '<br>')}</p>`).join('');
  const btn = button
    ? `<p style="margin:22px 0"><a href="${esc(button.href)}" style="background:#0b0b0c;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:600">${esc(button.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f4f4f6;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0b0b0c">
<div style="max-width:520px;margin:0 auto;padding:32px 20px"><div style="background:#fff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 20px">kasa<span style="color:#12b76a">.</span></p>${body}${btn}</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">You get this because you have a Kasa account.</p></div></body></html>`;
}

Deno.serve(async (req) => {
  const reqOrigin = req.headers.get('Origin') ?? '';
  const origin = reqOrigin === ALLOWED_ORIGIN || /^http:\/\/localhost:\d+$/.test(reqOrigin) ? reqOrigin : ALLOWED_ORIGIN;
  if (req.method === 'OPTIONS') return reply('ok', 200, origin);
  if (req.method !== 'POST') return reply({ error: 'method' }, 405, origin);

  const authHeader = req.headers.get('Authorization') ?? '';
  const asCaller = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: who } = await asCaller.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (!who?.user) return reply({ error: 'signin' }, 401, origin);
  const { data: isAdmin } = await asCaller.rpc('is_admin');
  if (isAdmin !== true) return reply({ error: 'not_admin' }, 403, origin);

  const key = env('RESEND_API_KEY');
  if (!key) return reply({ skipped: 'not_configured' }, 200, origin);

  let kind = '', target = '', message = '', lang = 'en';
  try {
    const b = await req.json();
    kind = String(b?.kind ?? '');
    target = String(b?.target ?? '');
    message = String(b?.message ?? '');
    lang = b?.lang === 'pl' ? 'pl' : 'en';
  } catch {
    return reply({ error: 'bad_request' }, 400, origin);
  }
  const uuid = /^[0-9a-f-]{36}$/;
  const pl = lang === 'pl';

  let to = '', subject = '', html = '';
  if (kind === 'approved') {
    if (!uuid.test(target)) return reply({ error: 'bad_request' }, 400, origin);
    const { data: p } = await service.from('profiles').select('email, display_name, approved').eq('id', target).maybeSingle();
    if (!p?.email || !p.approved) return reply({ error: 'not_found' }, 404, origin);
    to = p.email;
    const hi = p.display_name ? (pl ? `Cześć ${p.display_name},` : `Hi ${p.display_name},`) : pl ? 'Cześć,' : 'Hi,';
    subject = pl ? 'Twoje konto Kasa jest gotowe' : 'Your Kasa account is ready';
    html = page(
      [hi, pl ? 'Twoje konto zostało zatwierdzone – możesz się już zalogować.' : 'Your account has been approved – you can sign in now.'],
      { href: APP_URL, label: pl ? 'Otwórz Kasa' : 'Open Kasa' },
    );
  } else if (kind === 'reply') {
    if (!uuid.test(message)) return reply({ error: 'bad_request' }, 400, origin);
    const { data: m } = await service.from('messages').select('user_id, reply').eq('id', message).maybeSingle();
    if (!m?.reply) return reply({ error: 'not_found' }, 404, origin);
    const { data: p } = await service.from('profiles').select('email').eq('id', m.user_id).maybeSingle();
    if (!p?.email) return reply({ error: 'not_found' }, 404, origin);
    to = p.email;
    subject = pl ? 'Odpowiedź na Twoją wiadomość do Kasa' : 'A reply to your message to Kasa';
    html = page(
      [pl ? 'Odpowiedzieliśmy na Twoją wiadomość:' : 'We replied to your message:', m.reply],
      { href: `${APP_URL}#settings`, label: pl ? 'Zobacz w Kasa' : 'See it in Kasa' },
    );
  } else return reply({ error: 'bad_action' }, 400, origin);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `kasa-${kind}-${target || message}-${Math.floor(Date.now() / 600_000)}` },
    body: JSON.stringify({ from: env('EMAIL_FROM') || 'Kasa <onboarding@resend.dev>', to: [to], subject, html }),
  });
  if (!res.ok) {
    console.error('Resend failed', res.status, await res.text().catch(() => ''));
    return reply({ error: 'send_failed' }, 502, origin);
  }
  return reply({ ok: true }, 200, origin);
});
