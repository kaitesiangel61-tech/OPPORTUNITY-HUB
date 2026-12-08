# Opportunity Hub — Moderator Verification Guide (One-Page Checklist)

Before approving any opportunity for publication on **Opportunity Hub**, every moderator must complete these five verification checks in **Opportunity Hub Admin → Review queue**.

---

## 1. Official Link & Source Verification
- Open the **Official link** in a new browser tab and confirm it uses `https://` and belongs to the genuine issuing institution (university, ministry, agency, NGO, or official employer portal).
- Reject or replace third-party blog reposts, link shorteners, or unverified social posts with the primary official page.
- Fill in **Source name** (minimum 2 characters), **Source URL** (when helpful), and **Date checked** (`YYYY-MM-DD`). Firestore security rules require both **Source name** and **Date checked** before a listing can be published.

## 2. Deadline, Location & Participation Format
- Verify the **Deadline** matches the official announcement and has not passed. If a deadline is already in the past, either mark it **Expired** or request an updated cycle URL.
- Confirm **Type** (`education`, `work`, or `internships`), **Location**, **Country**, and **Remote participation** (**On-site**, **Remote**, or **Both**).

## 3. Fee Disclosures & Fraud Screening
- Check for advisory warnings triggered by phrases such as `"application fee"`, `"processing fee"`, or `"placement fee"`.
- **Policy:** Standard, transparent fees disclosed by verified users or official institutions (e.g., official university application fees) are acceptable only if clearly documented on the official source page.
- **Reject** immediately (with a clear reason) if the listing asks applicants for unverified payments, personal transfers, or third-party placement fees not shown on the official institution website.

## 4. Summary, Eligibility & Video Quality
- Confirm the **Summary** accurately describes the opportunity in 400 characters or fewer without promotional exaggeration.
- Confirm **Eligibility** matches the official page (academic level, nationality/region, experience).
- If an optional **YouTube URL** is included, verify it matches the opportunity and is not misleading.

## 5. Choosing an Action & Handling Legal Questions
- **Approve:** Publishes the listing on the public site and writes an immutable entry to `auditLog`.
- **Request changes (reason required):** Leaves the item out of public view while noting what needs fixing.
- **Reject (reason required):** Closes invalid, duplicate, spam, or fraudulent listings.
- **Remove published listing (reason required):** Hides the listing from public view while retaining the record and audit trail (never deleted).
- **Legal escalations:** Flag copyright/trademark notices, personal-data leaks, impersonation, or legal/compliance questions to an Admin immediately instead of deciding silently.
