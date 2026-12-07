# Sign-in email templates

Branded templates for the emails Supabase sends: confirm sign-up, sign-in link, password reset and the rest, plus the security notices (password changed, two-step sign-in turned on and so on). They're in English, with the Kasa logo (loaded from the website) and brand colours.

## Putting them in Supabase

The easiest way is to open [`PASTE-INTO-SUPABASE.md`](PASTE-INTO-SUPABASE.md), which has every subject and body ready to copy. In Supabase, go to **Authentication → Emails**. For each template in the table below:

1. Pick the template's tab.
2. Paste the **Subject** from the table.
3. Replace the whole **Body** with the contents of the `.html` file.
4. Press **Save**.

| Supabase template | Subject | Body (paste the whole file) |
| --- | --- | --- |
| Authentication: Confirm sign up | `Confirm your email for Kasa Finance` | `confirm-signup.html` |
| Authentication: Magic link or OTP | `Your Kasa Finance sign-in link` | `magic-link.html` |
| Authentication: Reset password | `Reset your Kasa Finance password` | `reset-password.html` |
| Authentication: Change email address | `Confirm your new email for Kasa Finance` | `change-email.html` |
| Authentication: Invite user | `You're invited to Kasa Finance` | `invite.html` |
| Authentication: Reauthentication | `Your Kasa Finance confirmation code` | `reauthentication.html` |
| Security: Password changed | `Your Kasa Finance password was changed` | `password-changed.html` |
| Security: Email address changed | `Your Kasa Finance email address was changed` | `email-changed.html` |
| Security: Phone number changed | `Your Kasa Finance phone number was changed` | `phone-changed.html` |
| Security: Sign-in method linked | `A new way to sign in was added` | `sign-in-method-linked.html` |
| Security: Sign-in method removed | `A way to sign in was removed` | `sign-in-method-removed.html` |
| Security: MFA method added | `Two-step sign-in was turned on` | `mfa-added.html` |
| Security: MFA method removed | `Two-step sign-in was turned off` | `mfa-removed.html` |

The sign-in link email shows a 6-digit code as well as the button, because the app lets people type the code instead.

## Changing the wording

Edit `make.cjs` and run `node supabase/email-templates/make.cjs`. Supabase fills in the parts in `{{ }}`:

- `{{ .ConfirmationURL }}`: the link
- `{{ .Token }}`: the 6-digit code
- `{{ .Email }}` and `{{ .NewEmail }}`: the person's email address, and their new address for a change of email
- `{{ .SiteURL }}`: your Site URL from Authentication → URL Configuration

The Polish wording is kept in `make.cjs` next to each English line. Supabase's preview shows `{{ if … }}` code as plain text, which is why these are English-only for now.

Don't put spending data or anything private in these emails.
