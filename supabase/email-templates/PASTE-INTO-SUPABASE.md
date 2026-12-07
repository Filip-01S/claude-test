# Paste these into Supabase

In Supabase, go to **Authentication → Emails**. For each heading below, open that template, replace the **Subject** and the whole **Body** (Source tab), and press **Save changes**. Use the **Source** tab to paste. The Security ones also need their switch turned on if you want them sent.

## Authentication → Confirm sign up

**Subject**

```
Confirm your email for Kasa Finance
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">Welcome to Kasa Finance!</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">Tap the button to confirm your email address and finish setting up your account.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Confirm my email</a></td></tr></table><p style="margin:18px 0 0;color:#66666e;font-size:13px">If this wasn't you, ignore this email – nothing changes.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Authentication → Magic link or OTP

**Subject**

```
Your Kasa Finance sign-in link
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">Tap the button to sign in. The link works once and expires in an hour.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Sign in to Kasa Finance</a></td></tr></table><p style="margin:0 0 6px;color:#66666e;font-size:14px">Or type this code in the app:</p><p style="margin:0 0 20px;display:inline-block;background:#e8f8ef;color:#0b0b0c;border-radius:12px;padding:10px 18px;font-size:30px;font-weight:800;letter-spacing:6px;font-family:ui-monospace,Menlo,Consolas,monospace">{{ .Token }}</p><p style="margin:18px 0 0;color:#66666e;font-size:13px">If this wasn't you, ignore this email – nothing changes.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Authentication → Reset password

**Subject**

```
Reset your Kasa Finance password
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">Someone asked to reset the password for this account.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">Tap the button to sign in – you won't need your old password.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Sign in to Kasa Finance</a></td></tr></table><p style="margin:18px 0 0;color:#66666e;font-size:13px">If this wasn't you, ignore this email – nothing changes.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Authentication → Change email address

**Subject**

```
Confirm your new email for Kasa Finance
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">Confirm that you want to change your email from {{ .Email }} to {{ .NewEmail }}.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Confirm the change</a></td></tr></table><p style="margin:18px 0 0;color:#66666e;font-size:13px">If you didn't ask for this, sign in and change your password.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Authentication → Invite user

**Subject**

```
You're invited to Kasa Finance
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">You've been invited to Kasa Finance, a budgeting app for life in the UK – in pounds or złoty.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Accept the invite</a></td></tr></table><p style="margin:18px 0 0;color:#66666e;font-size:13px">If this wasn't you, ignore this email – nothing changes.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Authentication → Reauthentication

**Subject**

```
Your Kasa Finance confirmation code
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 6px;color:#66666e;font-size:14px">Enter this code to confirm it’s you:</p><p style="margin:0 0 20px;display:inline-block;background:#e8f8ef;color:#0b0b0c;border-radius:12px;padding:10px 18px;font-size:30px;font-weight:800;letter-spacing:6px;font-family:ui-monospace,Menlo,Consolas,monospace">{{ .Token }}</p><p style="margin:18px 0 0;color:#66666e;font-size:13px">If this wasn't you, ignore this email – nothing changes.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → Password changed

**Subject**

```
Your Kasa Finance password was changed
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">The password for {{ .Email }} was just changed.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → Email address changed

**Subject**

```
Your Kasa Finance email address was changed
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">The email address on your Kasa Finance account was changed to {{ .Email }}.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → Phone number changed

**Subject**

```
Your Kasa Finance phone number was changed
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">The phone number on the Kasa Finance account {{ .Email }} was changed.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → Sign-in method linked

**Subject**

```
A new way to sign in was added
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">A new sign-in method was added to the Kasa Finance account {{ .Email }}.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → Sign-in method removed

**Subject**

```
A way to sign in was removed
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">A sign-in method was removed from the Kasa Finance account {{ .Email }}.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → MFA method added

**Subject**

```
Two-step sign-in was turned on
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">An authenticator app was added to the Kasa Finance account {{ .Email }}. From now on you’ll need a code from it to sign in.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Security → MFA method removed

**Subject**

```
Two-step sign-in was turned off
```

**Body**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Kasa Finance</title></head>
<body style="margin:0;padding:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="background:#0b0b0c;border-radius:18px 18px 0 0;padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="https://filip-01s.github.io/claude-test/pwa-192.png" width="40" height="40" alt="Kasa Finance" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font-size:22px;color:#ffffff;white-space:nowrap"><strong style="font-weight:800">kasa</strong> <span style="font-weight:500">finance</span><span style="color:#32d583;font-weight:800">.</span></td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:#12b76a;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:28px">
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">An authenticator app was removed from the Kasa Finance account {{ .Email }}.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If this was you, there’s nothing to do.</p><p style="margin:0 0 14px;font-size:16px;line-height:1.5">If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr><td style="background:#12b76a;border-radius:12px"><a href="{{ .SiteURL }}" style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">Open Kasa Finance</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;color:#77777f;font-size:12px;line-height:1.5">
You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.<br>
<a href="https://filip-01s.github.io/claude-test/" style="color:#77777f">Kasa Finance</a> · Budgeting for life in the UK, in pounds or złoty
</td></tr>
</table>
</td></tr></table>
</body></html>
```
