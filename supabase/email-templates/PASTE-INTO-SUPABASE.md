# Paste these into Supabase

In Supabase, go to **Authentication → Emails**. For each heading below, open that template, replace the **Subject** and the whole **Body** (Source tab), and press **Save changes**. The Security ones also need their switch turned on if you want them sent.

## Authentication → Confirm sign up

**Subject**

```
{{ if eq .Data.lang "pl" }}Potwierdź adres e-mail w Kasa Finance{{ else }}Confirm your email for Kasa Finance{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Witaj w Kasa Finance!{{ else }}Welcome to Kasa Finance!{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Kliknij przycisk, aby potwierdzić adres e-mail i dokończyć zakładanie konta.{{ else }}Tap the button to confirm your email address and finish setting up your account.{{ end }}</p><p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Potwierdź e-mail{{ else }}Confirm my email{{ end }}</a></p><p style="margin:18px 0 0;color:#66666e;font-size:13px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zignoruj tę wiadomość – nic się nie zmieni.{{ else }}If this wasn't you, ignore this email – nothing changes.{{ end }}</p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Authentication → Magic link or OTP

**Subject**

```
{{ if eq .Data.lang "pl" }}Link do logowania w Kasa Finance{{ else }}Your Kasa Finance sign-in link{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Kliknij przycisk, aby się zalogować. Link działa raz i wygasa po godzinie.{{ else }}Tap the button to sign in. The link works once and expires in an hour.{{ end }}</p><p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Zaloguj się{{ else }}Sign in to Kasa Finance{{ end }}</a></p><p style="margin:0 0 6px;color:#66666e;font-size:14px">{{ if eq .Data.lang "pl" }}Albo wpisz ten kod w aplikacji:{{ else }}Or type this code in the app:{{ end }}</p><p style="margin:0 0 20px;font-size:30px;font-weight:800;letter-spacing:6px;font-family:ui-monospace,Menlo,Consolas,monospace">{{ .Token }}</p><p style="margin:18px 0 0;color:#66666e;font-size:13px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zignoruj tę wiadomość – nic się nie zmieni.{{ else }}If this wasn't you, ignore this email – nothing changes.{{ end }}</p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Authentication → Reset password

**Subject**

```
{{ if eq .Data.lang "pl" }}Zresetuj hasło do Kasa Finance{{ else }}Reset your Kasa Finance password{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Ktoś poprosił o zresetowanie hasła do tego konta.{{ else }}Someone asked to reset the password for this account.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Kliknij przycisk, aby się zalogować – stare hasło nie będzie potrzebne.{{ else }}Tap the button to sign in – you won't need your old password.{{ end }}</p><p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Zaloguj się{{ else }}Sign in to Kasa Finance{{ end }}</a></p><p style="margin:18px 0 0;color:#66666e;font-size:13px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zignoruj tę wiadomość – nic się nie zmieni.{{ else }}If this wasn't you, ignore this email – nothing changes.{{ end }}</p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Authentication → Change email address

**Subject**

```
{{ if eq .Data.lang "pl" }}Potwierdź nowy adres e-mail w Kasa Finance{{ else }}Confirm your new email for Kasa Finance{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Potwierdź, że chcesz zmienić adres e-mail z {{ .Email }} na {{ .NewEmail }}.{{ else }}Confirm that you want to change your email from {{ .Email }} to {{ .NewEmail }}.{{ end }}</p><p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Potwierdź zmianę{{ else }}Confirm the change{{ end }}</a></p><p style="margin:18px 0 0;color:#66666e;font-size:13px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się i zmień hasło.{{ else }}If you didn't ask for this, sign in and change your password.{{ end }}</p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Authentication → Invite user

**Subject**

```
{{ if eq .Data.lang "pl" }}Zaproszenie do Kasa Finance{{ else }}You're invited to Kasa Finance{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Masz zaproszenie do Kasa Finance – aplikacji do budżetu na życie w UK, w funtach lub złotówkach.{{ else }}You've been invited to Kasa Finance, a budgeting app for life in the UK – in pounds or złoty.{{ end }}</p><p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Przyjmij zaproszenie{{ else }}Accept the invite{{ end }}</a></p><p style="margin:18px 0 0;color:#66666e;font-size:13px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zignoruj tę wiadomość – nic się nie zmieni.{{ else }}If this wasn't you, ignore this email – nothing changes.{{ end }}</p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Authentication → Reauthentication

**Subject**

```
{{ if eq .Data.lang "pl" }}Kod potwierdzenia Kasa Finance{{ else }}Your Kasa Finance confirmation code{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 6px;color:#66666e;font-size:14px">{{ if eq .Data.lang "pl" }}Wpisz ten kod, aby potwierdzić, że to Ty:{{ else }}Enter this code to confirm it’s you:{{ end }}</p><p style="margin:0 0 20px;font-size:30px;font-weight:800;letter-spacing:6px;font-family:ui-monospace,Menlo,Consolas,monospace">{{ .Token }}</p><p style="margin:18px 0 0;color:#66666e;font-size:13px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zignoruj tę wiadomość – nic się nie zmieni.{{ else }}If this wasn't you, ignore this email – nothing changes.{{ end }}</p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → Password changed

**Subject**

```
{{ if eq .Data.lang "pl" }}Zmieniono hasło do Kasa Finance{{ else }}Your Kasa Finance password was changed{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Hasło do konta {{ .Email }} zostało właśnie zmienione.{{ else }}The password for {{ .Email }} was just changed.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → Email address changed

**Subject**

```
{{ if eq .Data.lang "pl" }}Zmieniono adres e-mail w Kasa Finance{{ else }}Your Kasa Finance email address was changed{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Adres e-mail Twojego konta Kasa Finance zmieniono na {{ .Email }}.{{ else }}The email address on your Kasa Finance account was changed to {{ .Email }}.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → Phone number changed

**Subject**

```
{{ if eq .Data.lang "pl" }}Zmieniono numer telefonu w Kasa Finance{{ else }}Your Kasa Finance phone number was changed{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Numer telefonu konta Kasa Finance {{ .Email }} został zmieniony.{{ else }}The phone number on the Kasa Finance account {{ .Email }} was changed.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → Sign-in method linked

**Subject**

```
{{ if eq .Data.lang "pl" }}Dodano nowy sposób logowania{{ else }}A new way to sign in was added{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Do konta Kasa Finance {{ .Email }} dodano nowy sposób logowania.{{ else }}A new sign-in method was added to the Kasa Finance account {{ .Email }}.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → Sign-in method removed

**Subject**

```
{{ if eq .Data.lang "pl" }}Usunięto sposób logowania{{ else }}A way to sign in was removed{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Z konta Kasa Finance {{ .Email }} usunięto sposób logowania.{{ else }}A sign-in method was removed from the Kasa Finance account {{ .Email }}.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → MFA method added

**Subject**

```
{{ if eq .Data.lang "pl" }}Włączono logowanie dwuetapowe{{ else }}Two-step sign-in was turned on{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Do konta Kasa Finance {{ .Email }} dodano aplikację uwierzytelniającą. Od teraz do logowania potrzebny będzie kod z niej.{{ else }}An authenticator app was added to the Kasa Finance account {{ .Email }}. From now on you’ll need a code from it to sign in.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```

## Security → MFA method removed

**Subject**

```
{{ if eq .Data.lang "pl" }}Wyłączono logowanie dwuetapowe{{ else }}Two-step sign-in was turned off{{ end }}
```

**Body**

```html
<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kasa Finance</title></head>
<body style="margin:0;background:#f4f4f6;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0b0c;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:18px;padding:28px">
<p style="font-size:22px;font-weight:800;margin:0 0 22px">kasa <span style="font-weight:500">finance</span><span style="color:#12b76a">.</span></p>
<p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Z konta Kasa Finance {{ .Email }} usunięto aplikację uwierzytelniającą.{{ else }}An authenticator app was removed from the Kasa Finance account {{ .Email }}.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to Ty, nie musisz nic robić.{{ else }}If this was you, there’s nothing to do.{{ end }}</p><p style="margin:0 0 14px">{{ if eq .Data.lang "pl" }}Jeśli to nie Ty, zaloguj się, zmień hasło i daj nam znać w Ustawienia → Kontakt i skargi.{{ else }}If it wasn't, sign in now, change your password and use Settings → Contact & complaints to tell us.{{ end }}</p><p style="margin:24px 0"><a href="{{ .SiteURL }}" style="display:inline-block;background:#0b0b0c;color:#ffffff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700">{{ if eq .Data.lang "pl" }}Otwórz Kasa Finance{{ else }}Open Kasa Finance{{ end }}</a></p>
</div>
<p style="color:#77777f;font-size:12px;margin:16px 8px">{{ if eq .Data.lang "pl" }}Dostajesz tę wiadomość, bo ktoś użył tego adresu w Kasa Finance. Nigdy nie prosimy e-mailem o login do banku ani hasło.{{ else }}You're getting this because someone used this address with Kasa Finance. We never ask for your bank login or password by email.{{ end }}</p>
</div></body></html>
```
