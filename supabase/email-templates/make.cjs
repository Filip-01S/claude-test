// Builds the Supabase Auth email templates in this folder. Run: node supabase/email-templates/make.cjs
// English only. The Polish wording is kept next to each line in case it's wanted later.
const fs = require('fs');
const path = require('path');

const LOGO = 'https://filip-01s.github.io/claude-test/pwa-192.png';
const SITE = 'https://filip-01s.github.io/claude-test/';
// eslint-disable-next-line no-unused-vars
const both = (en, _pl) => en;

const button = (href, en, pl) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="${href}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">${both(en, pl)}</a></td></tr></table>`;
const code = (en, pl) =>
  `<p style="margin:0 0 6px;color:#66666e;font-size:14px">${both(en, pl)}</p><p style="margin:0 0 20px;display:inline-block;background:#e8f8ef;color:#0b0b0c;border-radius:12px;padding:10px 18px;font-size:30px;font-weight:800;letter-spacing:6px;font-family:ui-monospace,Menlo,Consolas,monospace">{{ .Token }}</p>`;
const p = (en, pl) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${both(en, pl)}</p>`;
const small = (en, pl) => `<p style="margin:18px 0 0;color:#66666e;font-size:13px">${both(en, pl)}</p>`;

const layout = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="${LOGO}" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
${body}
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
${both(
  "You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.",
  'Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.',
)}<br>
<a href="${SITE}" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
`;

const ignore = small(
  "If this wasn't you, ignore this email – nothing changes.",
  'Jeśli to nie Ty, zignoruj tę wiadomość – nic się nie zmieni.',
);

const notice = (supabase, en, pl, enText, plText) => ({
  supabase,
  section: 'Security',
  subject: both(en, pl),
  body:
    p(enText, plText) +
    p('If this was you, there’s nothing to do.', 'Jeśli to Ty, nie musisz nic robić.') +
    p("If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.", 'Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.') +
    button('{{ .SiteURL }}', 'Open Kasa Finance', 'Otwórz Kasa Finance'),
});

const templates = {
  'confirm-signup': {
    supabase: 'Confirm sign up',
    subject: both('Confirm your email for Kasa Finance', 'Potwierdź adres e-mail w Kasa Finance'),
    body:
      p('Welcome to Kasa Finance!', 'Witaj w Kasa Finance!') +
      p('Tap the button to confirm your email address and finish setting up your account.', 'Kliknij przycisk, aby potwierdzić adres e-mail i dokończyć zakładanie konta.') +
      button('{{ .ConfirmationURL }}', 'Confirm my email', 'Potwierdź e-mail') +
      ignore,
  },
  'magic-link': {
    supabase: 'Magic link or OTP',
    subject: both('Your Kasa Finance sign-in link', 'Link do logowania w Kasa Finance'),
    body:
      p('Tap the button to sign in. The link works once and expires in an hour.', 'Kliknij przycisk, aby się zalogować. Link działa raz i wygasa po godzinie.') +
      button('{{ .ConfirmationURL }}', 'Sign in to Kasa Finance', 'Zaloguj się') +
      code('Or type this code in the app:', 'Albo wpisz ten kod w aplikacji:') +
      ignore,
  },
  'reset-password': {
    supabase: 'Reset password',
    subject: both('Reset your Kasa Finance password', 'Zresetuj hasło do Kasa Finance'),
    body:
      p('Someone asked to reset the password for this account.', 'Ktoś poprosił o zresetowanie hasła do tego konta.') +
      p("Tap the button to sign in – you won't need your old password.", 'Kliknij przycisk, aby się zalogować – stare hasło nie będzie potrzebne.') +
      button('{{ .ConfirmationURL }}', 'Sign in to Kasa Finance', 'Zaloguj się') +
      ignore,
  },
  'change-email': {
    supabase: 'Change email address',
    subject: both('Confirm your new email for Kasa Finance', 'Potwierdź nowy adres e-mail w Kasa Finance'),
    body:
      p('Confirm that you want to change your email from {{ .Email }} to {{ .NewEmail }}.', 'Potwierdź, że chcesz zmienić adres e-mail z {{ .Email }} na {{ .NewEmail }}.') +
      button('{{ .ConfirmationURL }}', 'Confirm the change', 'Potwierdź zmianę') +
      small("If you didn't ask for this, sign in and change your password.", 'Jeśli to nie Ty, zaloguj się i zmień hasło.'),
  },
  'invite': {
    supabase: 'Invite user',
    subject: both("You're invited to Kasa Finance", 'Zaproszenie do Kasa Finance'),
    body:
      p("You've been invited to Kasa Finance, a budgeting app for life in the UK – in pounds or złoty.", 'Masz zaproszenie do Kasa Finance – aplikacji do budżetu na życie w UK, w funtach lub złotówkach.') +
      button('{{ .ConfirmationURL }}', 'Accept the invite', 'Przyjmij zaproszenie') +
      ignore,
  },
  'reauthentication': {
    supabase: 'Reauthentication',
    subject: both('Your Kasa Finance confirmation code', 'Kod potwierdzenia Kasa Finance'),
    body: code('Enter this code to confirm it’s you:', 'Wpisz ten kod, aby potwierdzić, że to Ty:') + ignore,
  },
  // Security notices (Authentication → Emails → Security). Only {{ .Email }} is used, which every notice has.
  'password-changed': notice('Password changed', 'Your Kasa Finance password was changed', 'Zmieniono hasło do Kasa Finance',
    'The password for {{ .Email }} was just changed.', 'Hasło do konta {{ .Email }} zostało właśnie zmienione.'),
  'email-changed': notice('Email address changed', 'Your Kasa Finance email address was changed', 'Zmieniono adres e-mail w Kasa Finance',
    'The email address on your Kasa Finance account was changed to {{ .Email }}.', 'Adres e-mail Twojego konta Kasa Finance zmieniono na {{ .Email }}.'),
  'phone-changed': notice('Phone number changed', 'Your Kasa Finance phone number was changed', 'Zmieniono numer telefonu w Kasa Finance',
    'The phone number on the Kasa Finance account {{ .Email }} was changed.', 'Numer telefonu konta Kasa Finance {{ .Email }} został zmieniony.'),
  'sign-in-method-linked': notice('Sign-in method linked', 'A new way to sign in was added', 'Dodano nowy sposób logowania',
    'A new sign-in method was added to the Kasa Finance account {{ .Email }}.', 'Do konta Kasa Finance {{ .Email }} dodano nowy sposób logowania.'),
  'sign-in-method-removed': notice('Sign-in method removed', 'A way to sign in was removed', 'Usunięto sposób logowania',
    'A sign-in method was removed from the Kasa Finance account {{ .Email }}.', 'Z konta Kasa Finance {{ .Email }} usunięto sposób logowania.'),
  'mfa-added': notice('MFA method added', 'Two-step sign-in was turned on', 'Włączono logowanie dwuetapowe',
    'An authenticator app was added to the Kasa Finance account {{ .Email }}. From now on you’ll need a code from it to sign in.', 'Do konta Kasa Finance {{ .Email }} dodano aplikację uwierzytelniającą. Od teraz do logowania potrzebny będzie kod z niej.'),
  'mfa-removed': notice('MFA method removed', 'Two-step sign-in was turned off', 'Wyłączono logowanie dwuetapowe',
    'An authenticator app was removed from the Kasa Finance account {{ .Email }}.', 'Z konta Kasa Finance {{ .Email }} usunięto aplikację uwierzytelniającą.'),
};

const dir = __dirname;
let guide = '# Paste these into Supabase\n\nIn Supabase, go to **Authentication → Emails**. For each heading below, open that template, replace the **Subject** and the whole **Body** (Source tab), and press **Save changes**. Use the **Source** tab to paste. The Security ones also need their switch turned on if you want them sent.\n';
let readme = '';
for (const [name, tpl] of Object.entries(templates)) {
  fs.writeFileSync(path.join(dir, `${name}.html`), layout('Kasa Finance', tpl.body));
  readme += `| ${tpl.section ?? 'Authentication'}: ${tpl.supabase} | \`${tpl.subject}\` | \`${name}.html\` |\n`;
  guide += `\n## ${tpl.section ?? 'Authentication'} → ${tpl.supabase}\n\n**Subject**\n\n\`\`\`\n${tpl.subject}\n\`\`\`\n\n**Body**\n\n\`\`\`html\n${layout('Kasa Finance', tpl.body).trim()}\n\`\`\`\n`;
}
process.stdout.write(`| Supabase template | Subject | Body (paste the whole file) |\n| --- | --- | --- |\n${readme}`);
fs.writeFileSync(path.join(dir, 'PASTE-INTO-SUPABASE.md'), guide);
console.error('Wrote', Object.keys(templates).length, 'templates');
