# AT@NewsLo — DPDP Rule 7 Personal Data Breach Runbook

Practical incident-response checklist aligned with **India DPDP Act 2023 (Section 8(6))** and **DPDP Rules 2025 (Rule 7)**. *(Educational/operational checklist — confirm statutory filing format with legal counsel if an incident occurs.)*

## 1. Detect & Contain (0–1 hour)
- Identify what data may be exposed (accounts, emails, phones, `reporter_applications`, `support_requests`, `ad_requests`, push subscriptions).
- Immediately rotate affected secrets in **Vercel → Settings → Environment Variables** and redeploy:
  - `ADMIN_ACCESS_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (if compromised)
  - `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`
  - `GEMINI_API_KEY`
  - `CRON_SECRET`
- Revoke any compromised Supabase Auth sessions / admin roles.
- **Do NOT delete security, access, or processing logs** — preserve them for investigation and DPDP Rule 6(1)(e) / Rule 8(3) 1-year retention.

## 2. Notify Affected Users Without Delay
Send a plain-language notice (Telugu & English) via email / in-app notice covering:
1. What happened (date, nature, extent of breach).
2. What personal data was affected.
3. Likely impact on the user.
4. Steps AT@NewsLo has taken to contain and fix it.
5. Recommended user actions (e.g., reset password, beware phishing).
6. Direct contact via `/grievance` for questions.

## 3. Notify the Data Protection Board of India (Rule 7)
- **Initial notification:** Without delay after becoming aware of a personal data breach.
- **Detailed update:** Within **72 hours** of becoming aware (unless an extension is allowed), documenting:
  - Description, date/time, duration, and root cause of the breach.
  - Categories and approximate count of affected Data Principals.
  - Mitigation/remediation actions completed and planned.
  - Copy/summary of user notifications sent.

## 4. Post-Incident Record
Save an internal post-mortem (timestamps, affected rows, key rotations, patches deployed, commit hash) for audit trail and regulator inquiries. Do not store raw secrets or passwords in the report.
