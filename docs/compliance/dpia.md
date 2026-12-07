# Data protection impact assessment (DPIA)

**Service:** Kasa Finance, a personal budgeting web app
**Assessed by:** _[your name]_
**Date:** 2 December 2026
**Next review:** before launching paid features, before adding bank connections, or in 12 months

## 1. Why a DPIA

Kasa Finance stores detailed records of people's income and spending. That isn't special category data, but it is sensitive financial information about private individuals at scale. The ICO recommends a DPIA for this kind of processing.

## 2. Description

- **What's collected:** People sign up with an email and password, and accounts are approved by hand during the beta. Users type in or import their income, spending, bills and goals.
- **Where it's stored:** Supabase, a hosted Postgres database plus sign-in service.
- **What the app does with it:** It shows dashboards and estimates.
- **What it never does:** There's no profiling for third parties, no advertising, no data sharing and no connection to bank accounts.

## 3. Necessity and proportionality

- **Data minimisation:** Only what users choose to enter is stored. Statement files are parsed on the device, and only the chosen rows are saved. There's no analytics or tracking.
- **Lawful basis:** Contract for the core service, and legitimate interests for security and admin logs (see the record of processing).
- **Transparency:** There's a privacy notice in the app (`#privacy`), linked from sign-up, and users agree to versioned terms.
- **User rights:**
  - Export: CSV, in Settings.
  - Correction: edit any entry.
  - Deletion: self-service account deletion, which removes everything.
  - Complaints: a Contact & complaints form, plus an admin inbox with a 30-day clock.

## 4. Risks and measures

Likelihood and severity are rated L (low), M (medium) or H (high).

| Risk | Likelihood | Severity | Measures | Residual |
|---|---|---|---|---|
| One user sees another's data | L | H | Row-level security on every table, requiring the row owner **and** an approved account. Automated tests prove isolation on every change. | L |
| Account takeover (stolen password) | M | H | Optional two-factor for users; required for admins. 10-character minimum passwords. Optional CAPTCHA. | L–M |
| Admin misuse or compromised admin | L | H | The admin screen shows counts and dates only, never entries. Two-factor is required. Every admin action is logged. Database dashboard access is limited to the operator. | L |
| Operator browsing user data via the hosting dashboard | L | M | Documented in the privacy notice. Policy: access only to fix problems or when legally required. Future option: end-to-end encryption. | L |
| Data breach at the hosting provider | L | H | Reputable provider with SOC 2. Data processing agreement signed. Breach plan in `breach-response.md`. | L–M |
| Data kept longer than needed | M | L | Self-service deletion. Declined accounts are deleted within 6 months. Log retention is 2 years. | L |
| Users rely on estimates as advice | M | M | "Not financial advice" in the terms and in the app. No product recommendations. | L |
| Children using the service | L | M | 18+ confirmation at sign-up. Manual approval during the beta. | L |
| Malicious script injection (XSS) stealing sessions | L | H | React escaping, a strict Content Security Policy, no third-party scripts. | L |

## 5. Outcome

With these measures, the residual risk is **low to medium** and acceptable. You don't need to consult the ICO beforehand.

**Actions before public launch:** see `docs/launch-checklist.md`. In particular:
- Sign the Supabase data processing agreement and confirm the region.
- Pay the ICO data protection fee.
- Move to a plan with backups.

**Sign-off:** Filip Sochal, 07/12/2026
