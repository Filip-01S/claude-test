# Data protection complaints procedure

The Data (Use and Access) Act 2025 (in force from 19 June 2026) requires controllers to have a way for people to complain about how their personal data is handled. It also sets out how such complaints must be dealt with.

## How people can complain

- **In the app:** Settings → Contact & complaints, and choose "Complaint" or "My data / privacy request". This works even before an account is approved, and from the "waiting for approval" screen.
- **By email** to the contact address shown in the privacy notice.
- **Any other way they choose:** a complaint is valid however it arrives, so log it in the inbox yourself if it comes by another route.

## What happens

1. **Acknowledge within 30 days.**
   - In Admin → Messages, tap **Acknowledge**, ideally with a short reply.
   - The inbox counts down the 30 days and turns amber at 21 days and red when overdue.
2. **Investigate.** Look into what happened and ask the person for anything you need. If someone complains on another person's behalf, check they're authorised.
3. **Keep them informed** if it's taking a while. Reply in the inbox; they see replies in Settings.
4. **Tell them the outcome** without undue delay, then mark the complaint **Resolved**.
5. **Point them to the ICO.** Every outcome message should say they can complain to the Information Commissioner's Office if they're unhappy: ico.org.uk/make-a-complaint, or 0303 123 1113.

## Data rights requests

Treat these the same way, but the legal deadline is **one month** from receipt to respond. The deadline can be extended by two months for complex requests, but tell them within the first month. This covers requests for access, correction, deletion, restriction and objection.

- **Access:** the user can export everything themselves in Settings → Export. If they ask you instead, run the export on their behalf. For the profile and messages, query them in Supabase.
- **Deletion:** the user can delete their own account in Settings. An admin can delete it in Admin → account → Delete.

## Records

Messages stay in the `messages` table until the account is deleted. The admin activity log records acknowledgements and resolutions.
