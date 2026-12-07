# Sign-in email templates

Branded templates for the emails Supabase sends: confirm sign-up, sign-in link, password reset and the rest, plus the security notices (password changed, two-step sign-in turned on and so on). Each one is in English, or in Polish when the person uses the app in Polish. The app saves their language on the account as `lang`.

## Putting them in Supabase

The easiest way is to open [`PASTE-INTO-SUPABASE.md`](PASTE-INTO-SUPABASE.md), which has every subject and body ready to copy. In Supabase, go to **Authentication → Emails**. For each template in the table below:

1. Pick the template's tab.
2. Paste the **Subject** from the table.
3. Replace the whole **Body** with the contents of the `.html` file.
4. Press **Save**.

| Supabase template | Subject | Body (paste the whole file) |
| --- | --- | --- |
| Authentication: Confirm sign up | `{{ if eq .Data.lang "pl" }}Potwierdź adres e-mail w Kasa Finance{{ else }}Confirm your email for Kasa Finance{{ end }}` | `confirm-signup.html` |
| Authentication: Magic link or OTP | `{{ if eq .Data.lang "pl" }}Link do logowania w Kasa Finance{{ else }}Your Kasa Finance sign-in link{{ end }}` | `magic-link.html` |
| Authentication: Reset password | `{{ if eq .Data.lang "pl" }}Zresetuj hasło do Kasa Finance{{ else }}Reset your Kasa Finance password{{ end }}` | `reset-password.html` |
| Authentication: Change email address | `{{ if eq .Data.lang "pl" }}Potwierdź nowy adres e-mail w Kasa Finance{{ else }}Confirm your new email for Kasa Finance{{ end }}` | `change-email.html` |
| Authentication: Invite user | `{{ if eq .Data.lang "pl" }}Zaproszenie do Kasa Finance{{ else }}You're invited to Kasa Finance{{ end }}` | `invite.html` |
| Authentication: Reauthentication | `{{ if eq .Data.lang "pl" }}Kod potwierdzenia Kasa Finance{{ else }}Your Kasa Finance confirmation code{{ end }}` | `reauthentication.html` |
| Security: Password changed | `{{ if eq .Data.lang "pl" }}Zmieniono hasło do Kasa Finance{{ else }}Your Kasa Finance password was changed{{ end }}` | `password-changed.html` |
| Security: Email address changed | `{{ if eq .Data.lang "pl" }}Zmieniono adres e-mail w Kasa Finance{{ else }}Your Kasa Finance email address was changed{{ end }}` | `email-changed.html` |
| Security: Phone number changed | `{{ if eq .Data.lang "pl" }}Zmieniono numer telefonu w Kasa Finance{{ else }}Your Kasa Finance phone number was changed{{ end }}` | `phone-changed.html` |
| Security: Sign-in method linked | `{{ if eq .Data.lang "pl" }}Dodano nowy sposób logowania{{ else }}A new way to sign in was added{{ end }}` | `sign-in-method-linked.html` |
| Security: Sign-in method removed | `{{ if eq .Data.lang "pl" }}Usunięto sposób logowania{{ else }}A way to sign in was removed{{ end }}` | `sign-in-method-removed.html` |
| Security: MFA method added | `{{ if eq .Data.lang "pl" }}Włączono logowanie dwuetapowe{{ else }}Two-step sign-in was turned on{{ end }}` | `mfa-added.html` |
| Security: MFA method removed | `{{ if eq .Data.lang "pl" }}Wyłączono logowanie dwuetapowe{{ else }}Two-step sign-in was turned off{{ end }}` | `mfa-removed.html` |

The sign-in link email shows a 6-digit code as well as the button, because the app lets people type the code instead.

## Changing the wording

Edit `make.cjs` and run `node supabase/email-templates/make.cjs`. Supabase fills in the parts in `{{ }}`:

- `{{ .ConfirmationURL }}`: the link
- `{{ .Token }}`: the 6-digit code
- `{{ .Email }}` and `{{ .NewEmail }}`: the person's email address, and their new address for a change of email
- `{{ .Data.lang }}`: their language

Don't put spending data or anything private in these emails.
