import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import nodemailer from 'npm:nodemailer@6.9.16';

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

const LOGO = `${APP_URL.replace(/\/?$/, '/')}pwa-192.png`;

// Same look as the Supabase sign-in emails in supabase/email-templates.
function page(lines: string[], button?: { href: string; label: string }, unsubscribe?: { href: string; pl: boolean }) {
  const body = lines.map((l) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${esc(l).replace(/\n/g, '<br>')}</p>`).join('');
  const btn = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="${esc(button.href)}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">${esc(button.label)}</a></td></tr></table>`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="${LOGO}" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table></td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">${body}${btn}</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">${
    unsubscribe
      ? unsubscribe.pl
        ? `Dostajesz ten e-mail, bo zapisano się na newsletter Kasa Finance. <a href="${esc(unsubscribe.href)}" style="color:#77777f">Wypisz się jednym kliknięciem</a>.`
        : `You get this because you signed up to the Kasa Finance newsletter. <a href="${esc(unsubscribe.href)}" style="color:#77777f">Unsubscribe in one click</a>.`
      : 'You get this because you have a Kasa Finance account.'
  } We never ask for your bank login or password by email.<br><a href="${esc(APP_URL)}" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty</td></tr>
</table></td></tr></table></body></html>`;
}

type Sent = { ok: true } | { error: string; status?: number; detail?: string };

/** Sends through SMTP (e.g. Gmail) when SMTP_* secrets are set, otherwise through Resend. */
async function deliver(to: string, subject: string, html: string, idem: string, headers: Record<string, string> = {}): Promise<Sent> {
  const smtpHost = env('SMTP_HOST');
  const smtpUser = env('SMTP_USER');
  const smtpPass = env('SMTP_PASS');
  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(env('SMTP_PORT') || '465');
    try {
      const transport = nodemailer.createTransport({ host: smtpHost, port, secure: port === 465, auth: { user: smtpUser, pass: smtpPass } });
      await transport.sendMail({ from: env('EMAIL_FROM') || `Kasa Finance <${smtpUser}>`, to, subject, html, headers });
      return { ok: true };
    } catch (e) {
      const detail = String((e as Error)?.message ?? e).slice(0, 300);
      console.error('SMTP failed', detail);
      return { error: 'send_failed', detail };
    }
  }
  const key = env('RESEND_API_KEY');
  if (!key) return { error: 'not_configured' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': idem },
    body: JSON.stringify({ from: env('EMAIL_FROM') || 'Kasa Finance <onboarding@resend.dev>', to: [to], subject, html, headers }),
  });
  if (res.ok) return { ok: true };
  const text = await res.text().catch(() => '');
  console.error('Resend failed', res.status, text);
  let detail = '';
  try {
    detail = String(JSON.parse(text)?.message ?? '');
  } catch {
    detail = text;
  }
  return { error: 'send_failed', status: res.status, detail: detail.slice(0, 300) };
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
  let kind = '', target = '', message = '', lang = 'en', subjectIn = '', bodyIn = '', testOnly = false;
  try {
    const b = await req.json();
    subjectIn = String(b?.subject ?? '').trim().slice(0, 150);
    bodyIn = String(b?.body ?? '').trim().slice(0, 10000);
    testOnly = b?.test === true;
    kind = String(b?.kind ?? '');
    target = String(b?.target ?? '');
    message = String(b?.message ?? '');
    lang = b?.lang === 'pl' ? 'pl' : 'en';
  } catch {
    return reply({ error: 'bad_request' }, 400, origin);
  }
  const uuid = /^[0-9a-f-]{36}$/;
  const pl = lang === 'pl';

  // Anyone signed in can ask for their own welcome email, once.
  if (kind === 'welcome') {
    const me = who.user.id;
    const { data: p } = await service.from('profiles').select('email, display_name, approved, rejected, welcome_sent_at').eq('id', me).maybeSingle();
    if (!p?.email || !p.approved || p.rejected) return reply({ error: 'not_found' }, 404, origin);
    if (p.welcome_sent_at) return reply({ skipped: 'already_sent' }, 200, origin);
    // Claim it first so two tabs can't both send.
    const { data: claimed } = await service.from('profiles').update({ welcome_sent_at: new Date().toISOString() }).eq('id', me).is('welcome_sent_at', null).select('id');
    if (!claimed?.length) return reply({ skipped: 'already_sent' }, 200, origin);
    const first = p.display_name ? p.display_name.split(' ')[0] : '';
    const sent = await deliver(
      p.email,
      pl ? 'Witaj w Kasa Finance – 3 szybkie wskazówki' : 'Welcome to Kasa Finance – 3 quick tips',
      page(
        pl
          ? [
              first ? `Cześć ${first},` : 'Cześć,',
              'Dzięki, że dołączasz do Kasa Finance. Trzy rzeczy, które od razu się przydadzą:',
              '1. Ustaw dzień wypłaty (Ustawienia → Miesiące i wypłata), żeby miesiące liczyły się od wypłaty do wypłaty.',
              '2. Dodaj stałe rachunki – czynsz, council tax, telefon. Wtedy kwota „bezpiecznie do wydania” jest prawdziwa.',
              '3. Dodaj aplikację do ekranu początkowego albo wczytaj wyciąg z banku, żeby zacząć z historią.',
              'Masz pytanie albo coś nie działa? Napisz w Ustawienia → Kontakt i skargi.',
            ]
          : [
              first ? `Hi ${first},` : 'Hi,',
              'Thanks for joining Kasa Finance. Three things that help straight away:',
              '1. Set your payday (Settings → Months & pay day), so your months run from pay to pay.',
              '2. Add your regular bills – rent, council tax, phone. Then "safe to spend" is the real number.',
              '3. Add the app to your home screen, or import a bank statement to start with some history.',
              'Got a question or something not working? Use Settings → Contact & complaints.',
            ],
        { href: APP_URL, label: pl ? 'Otwórz Kasa Finance' : 'Open Kasa Finance' },
      ),
      `kasa-welcome-${me}`,
    );
    if (!('ok' in sent)) await service.from('profiles').update({ welcome_sent_at: null }).eq('id', me);
    return reply(sent, 200, origin);
  }

  const { data: isAdmin } = await asCaller.rpc('is_admin');
  if (isAdmin !== true) return reply({ error: 'not_admin' }, 403, origin);

  // Newsletter: to everyone who opted in for that language (or just to the admin, as a test).
  if (kind === 'newsletter') {
    if (!subjectIn || !bodyIn) return reply({ error: 'bad_request' }, 400, origin);
    const paras = bodyIn.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    const unsubLink = (token: string) => `${APP_URL.replace(/\/?$/, '/')}#unsubscribe=${token}`;
    const mail = (token: string) => page(paras, { href: APP_URL, label: pl ? 'Otwórz Kasa Finance' : 'Open Kasa Finance' }, { href: unsubLink(token), pl });
    if (testOnly) {
      const { data: me } = await service.from('profiles').select('email, newsletter_token').eq('id', who.user.id).maybeSingle();
      if (!me?.email) return reply({ error: 'not_found' }, 404, origin);
      const sent = await deliver(me.email, `[Test] ${subjectIn}`, mail(me.newsletter_token), `kasa-nl-test-${who.user.id}-${Date.now()}`);
      return reply('ok' in sent ? { ok: true, to: me.email } : sent, 200, origin);
    }
    const { data: subs } = await service
      .from('profiles')
      .select('email, newsletter_token')
      .eq('newsletter', true)
      .eq('newsletter_lang', lang)
      .eq('approved', true)
      .eq('rejected', false)
      .not('email', 'is', null)
      .limit(400);
    const { data: row } = await service.from('newsletters').insert({ subject: subjectIn, body: bodyIn, lang, sent_by: who.user.id, recipients: 0 }).select('id').single();
    let ok = 0, failed = 0;
    let firstError: Sent | null = null;
    for (const s of subs ?? []) {
      const link = unsubLink(s.newsletter_token);
      const sent = await deliver(s.email, subjectIn, mail(s.newsletter_token), `kasa-nl-${row?.id}-${s.newsletter_token}`, {
        'List-Unsubscribe': `<${link}>`,
      });
      if ('ok' in sent) ok++;
      else {
        failed++;
        firstError ??= sent;
        if ((sent as { error: string }).error === 'not_configured') break;
      }
    }
    if (row?.id) await service.from('newsletters').update({ recipients: ok }).eq('id', row.id);
    if (!ok && firstError) return reply(firstError, 200, origin);
    return reply({ ok: true, sent: ok, failed }, 200, origin);
  }

  let to = '', subject = '', html = '';
  if (kind === 'approved') {
    if (!uuid.test(target)) return reply({ error: 'bad_request' }, 400, origin);
    const { data: p } = await service.from('profiles').select('email, display_name, approved').eq('id', target).maybeSingle();
    if (!p?.email || !p.approved) return reply({ error: 'not_found' }, 404, origin);
    to = p.email;
    const hi = p.display_name ? (pl ? `Cześć ${p.display_name},` : `Hi ${p.display_name},`) : pl ? 'Cześć,' : 'Hi,';
    subject = pl ? 'Twoje konto Kasa Finance jest gotowe' : 'Your Kasa Finance account is ready';
    html = page(
      [hi, pl ? 'Twoje konto zostało zatwierdzone – możesz się już zalogować.' : 'Your account has been approved – you can sign in now.'],
      { href: APP_URL, label: pl ? 'Otwórz Kasa Finance' : 'Open Kasa Finance' },
    );
  } else if (kind === 'reply') {
    if (!uuid.test(message)) return reply({ error: 'bad_request' }, 400, origin);
    const { data: m } = await service.from('messages').select('user_id, reply').eq('id', message).maybeSingle();
    if (!m?.reply) return reply({ error: 'not_found' }, 404, origin);
    const { data: p } = await service.from('profiles').select('email').eq('id', m.user_id).maybeSingle();
    if (!p?.email) return reply({ error: 'not_found' }, 404, origin);
    to = p.email;
    subject = pl ? 'Odpowiedź na Twoją wiadomość do Kasa Finance' : 'A reply to your message to Kasa Finance';
    html = page(
      [pl ? 'Odpowiedzieliśmy na Twoją wiadomość:' : 'We replied to your message:', m.reply],
      { href: `${APP_URL}#settings`, label: pl ? 'Zobacz w Kasa Finance' : 'See it in Kasa Finance' },
    );
  } else if (kind === 'test') {
    if (!who.user.email) return reply({ error: 'not_found' }, 404, origin);
    to = who.user.email;
    subject = pl ? 'Testowy e-mail z Kasa Finance' : 'Kasa Finance test email';
    html = page([pl ? 'E-maile działają. Ta wiadomość przyszła z panelu administratora.' : 'Emails are working. This was sent from the admin page.']);
  } else return reply({ error: 'bad_action' }, 400, origin);

  const sent = await deliver(to, subject, html, `kasa-${kind}-${target || message || who.user.id}-${Math.floor(Date.now() / 600_000)}`);
  // Only admins reach this point, and the provider's message says what to fix (wrong password, unverified domain).
  if (!('ok' in sent)) return reply(sent, 200, origin);
  return reply({ ok: true, to: kind === 'test' ? to : undefined }, 200, origin);
});
