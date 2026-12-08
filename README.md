# Opportunity Hub & Opportunity Hub Admin

**Opportunity Hub** is a public portal for discovering verified education, work, and internship opportunities (scholarships, university admissions, government/NGO jobs, remote roles, and internships) with optional YouTube explainers and direct links to official sources.

**Opportunity Hub Admin** is the private back-office web application for moderators and administrators to add, bulk-import, review, verify, and manage listings, organizations, roles, and audit logs. It shares the same Cloud Firestore database (`users`, `organizations`, `opportunities`, `auditLog`) and enforces strict role-based access control in both the interface and Firestore security rules.

---

## Project Structure

- `index.html` — Public **Opportunity Hub** entry point.
- `admin.html` — Private **Opportunity Hub Admin** entry point (`noindex, nofollow`).
- `server.ts` — Express server serving public vs. `admin.*` / `/admin` entries, Firebase ID token verification (`/api/auth/me`, `/api/opportunities/validate`), and server-side AI extraction (`/api/opportunities/extract`).
- `server-gemini.ts` — Server-side `@google/genai` integration (`gemini-4-hydrogen` with Google Search grounding and URL context) powering single-search autofill on the public submission form.
- `firestore.rules` — Hardened Firestore security rules enforcing verification, moderator/admin isolation, source checks, no self-role changes, staff-only org contact emails, and immutable audit logs.
- `firestore.indexes.json` — Composite indexes for active deadline-sorted queries and user submissions.
- `firestore.rules.test.ts` — Emulator security rules unit tests (including contributor publish denial and moderator role-change denial).
- `firebase-blueprint.json` — Firestore schema and collection blueprint.
- `security_spec.md` — Security invariants and adversarial test matrix.
- `templates/`
  - `opportunity-hub-import-template.csv` — Blank CSV import template with required column headers.
  - `opportunity-hub-sample-import.csv` — 5 sample rows clearly labeled `SAMPLE`.
- `MODERATOR_GUIDE.md` — One-page checklist for moderators before approving listings (also available in-app at `/admin/guide`).
- `src/` — Public React + TypeScript app (`pages/`, `components/`, `context/`, `lib/`, `types/`).
- `src/admin/` — Back-office React + TypeScript app (`pages/`, `components/`, `context/`, `lib/`).

---

## Setup Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Environment & Firebase configuration:**
   - In AI Studio, `firebase-applet-config.json` is automatically provisioned and `GEMINI_API_KEY` is provided in **Settings > Secrets**.
   - For standalone/local setups, copy `.env.example` to `.env`, set `GEMINI_API_KEY` (server-only, used for single-search submission autofill), and provide your Firebase Web SDK configuration values (or `firebase-applet-config.json`).
3. **Enable Authentication Providers in Firebase Console:**
   - Open **Firebase Console → Authentication → Sign-in method**.
   - Enable **Email/Password** and **Google** sign-in, and add your public domain and admin subdomain (e.g., `admin.yourdomain.com`) under **Authorized domains**.
4. **Deploy Firestore rules and composite indexes:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
5. **Run locally in development:**
   ```bash
   npm run dev
   ```
   - Public site: `http://localhost:3000/`
   - Opportunity Hub Admin: `http://localhost:3000/admin`

---

## Creating the First Admin

Roles are stored in `users/{uid}` and enforced by `firestore.rules`. No user—including an admin—can modify their own `role` field.

1. Open **Opportunity Hub** or **Opportunity Hub Admin** (`/admin`) and sign up or sign in with Google/Email using your admin account, then complete email verification so `users/{uid}` is created.
2. Open **Firebase Console → Firestore Database → `users` collection**.
3. Locate your user document (`users/{uid}`) and update `role` from `"contributor"` to `"admin"`.
4. Reload **Opportunity Hub Admin** (`/admin`) to access all admin and moderation screens, including **Users & roles** to promote other team members to `"moderator"` or `"admin"`.

*(Note: During initial setup, `firestore.rules` includes a bootstrap admin email check in `isBootstrappedAdmin()`. Review or remove that bootstrap helper before public production launch once your `users/{uid}` admin documents exist.)*

---

## How to Import a CSV

1. Open **Opportunity Hub Admin → Bulk import (CSV)** (`/admin/import`).
2. Click **Download CSV template** (or use `templates/opportunity-hub-import-template.csv`). To test the importer, use `templates/opportunity-hub-sample-import.csv` (5 rows marked `SAMPLE`).
3. Populate the 13 required columns:
   `title,type,location,country,is_remote,deadline,eligibility,summary,official_link,source_name,source_url,date_checked,organization`
   - `type`: `education`, `work`, or `internships`
   - `is_remote`: accepts `on-site`/`no`/`false`, `remote`/`yes`/`true`, or `both`/`hybrid`
   - `deadline` & `date_checked`: `YYYY-MM-DD`
   - `summary`: 10–400 characters
   - `official_link` & optional `source_url`: must start with `https://`
4. Upload the `.csv` file and inspect the **row-by-row validation preview table**. Rows with errors (missing title, non-`https://` link, invalid calendar date, unknown type, etc.) are flagged and skipped.
5. Click **Import valid rows as pending**. Only valid rows are saved with `status: "pending"`, `importedFrom: "csv"`, and an immutable `bulk_import` record in `auditLog` (file name, row count, and importing staff member).

---

## Review & Operations Workflow

1. **Dashboard (`/admin`):** Live counts for `pending`, `published`, `needs_changes`, `expired`, and `rejected` opportunities, plus a list of listings whose deadline falls within the next 14 days.
2. **Add opportunity (`/admin/add`):** Single-entry form with directory or inline organization selection, **On-site / Remote / Both** participation buttons, 400-character summary counter, past-deadline and fee-mention warnings, and **Save as draft** vs. **Publish now** (requires Source name and Date checked).
3. **Review queue (`/admin/review`):** Lists `pending` and `needs_changes` submissions with full fields, official link (`target="_blank"`), editable source details, and actions: **Approve** (requires Source name + Date checked), **Request changes** (requires reason), and **Reject** (requires reason).
4. **All opportunities (`/admin/opportunities`):** Search and filter across all statuses, types, countries, and organizations; edit any listing (edits to published listings are logged); manually mark listings **Expired**; or **Remove** published listings with a required reason (kept in Firestore as `status: "removed"`, never deleted).
5. **Link check helper (`/admin/link-check`):** Select listings and check their official links without automatically modifying status. Responses blocked by target sites' cross-origin browser security settings are honestly labeled **Could not verify** for manual verification.
6. **Organizations (`/admin/organizations`, Admins only):** Add, edit, and verify organizations (`name`, `website`, `country`, `verified`, plus staff-only `contactEmail` stored in `organizations/{orgId}/private/contact`).
7. **Users & roles (`/admin/users`, Admins only):** View users and assign `visitor`, `contributor`, `moderator`, or `admin` roles. Self-role changes are blocked in both UI and `firestore.rules`.
8. **Audit log (`/admin/audit`):** Read-only, immutable log of every action (who, what, which record, when, reason), searchable by user, action, and date range.
9. **Moderator guide (`/admin/guide` & `MODERATOR_GUIDE.md`):** One-page pre-approval verification checklist.

---

## Deploying on a Separate Subdomain (e.g., `admin.yourdomain.com`)

The production Vite build (`npm run build`) generates two independent HTML entry points:
- `dist/index.html` — Public **Opportunity Hub**
- `dist/admin.html` — Private **Opportunity Hub Admin**

### Option A: Using the included Node/Express server (`server.ts`)
1. Build both bundles:
   ```bash
   npm run build
   ```
2. Start the production server (`NODE_ENV=production node server.ts`, or `npm start`).
3. Point both `yourdomain.com` and `admin.yourdomain.com` DNS/load balancer to your server:
   - Requests whose `Host` (or `X-Forwarded-Host`) starts with `admin.` automatically serve `dist/admin.html` for all admin routes (`/`, `/review`, `/opportunities`, etc.).
   - Requests on `yourdomain.com` serve `dist/index.html` (while `/admin*` also routes to `dist/admin.html` if needed, or can be blocked at your CDN/reverse proxy on the public domain so only `admin.yourdomain.com` reaches the admin app).
4. Add `admin.yourdomain.com` to **Firebase Console → Authentication → Settings → Authorized domains**.

### Option B: Separate Static Hosting / Firebase Hosting Multi-Site
If hosting statically without `server.ts`, configure your `admin.yourdomain.com` site/CDN rewrite rules to serve `dist/admin.html` as the SPA fallback (`/* -> /admin.html`), and configure `yourdomain.com` to serve `dist/index.html` while omitting `admin.html` from the public deployment artifact.

---

## Running Tests & Linting

- **TypeScript type-check:** `npm run lint`
- **Firestore rules static lint:** `npm run lint:rules`
- **Unit tests (validation & CSV import):** `npm test`
- **Firestore security rules tests (requires Java 11+ & Firebase Emulator Suite):** `npm run test:rules`

---

## Flagged Legal & Launch Review Checklist

Please review the following items with legal/compliance counsel before public launch:
- [ ] Review and finalize Privacy Policy (`/privacy`) and Terms of Use (`/terms`), including data retention and account-deletion handling.
- [ ] Confirm fee-disclosure moderation policy (allowing disclosed official fees submitted by verified users/institutions while rejecting unauthorized pay-to-apply listings).
- [ ] Confirm takedown and copyright/trademark escalation process for third-party listings.
- [ ] Review/remove the `isBootstrappedAdmin()` email check in `firestore.rules` after your production admin user documents exist.
- [ ] Run `npm run test:rules` with the Firebase Emulator Suite in CI/CD before deploying rules updates.
