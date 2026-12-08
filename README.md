# Opportunity Hub

Opportunity Hub helps people discover existing education, work, and internship opportunities (scholarships, university admissions, government and NGO jobs, remote roles, and internships) with short video explainers and direct links to official sources. Applicants never pay to apply.

---

## Project Structure

- `firestore.rules` — Hardened Firestore security rules enforcing verification, role isolation, URL/length limits, and immutable audit logs.
- `firestore.indexes.json` — Firestore composite indexes for active deadline-sorted queries and user submissions.
- `firestore.rules.test.ts` — Security rules unit tests (via `@firebase/rules-unit-testing` and Vitest).
- `firebase-blueprint.json` — Entity and collection blueprint.
- `security_spec.md` — Security invariants and adversarial test matrix.
- `scripts/seed.ts` — Seed script creating 8 `SAMPLE` opportunities using only approved official homepages.
- `scripts/scheduledExpiry.todo.ts` — Scheduled Cloud Function template (`TODO` until Cloud Functions are deployed).
- `src/` — React + TypeScript application (`pages/`, `components/`, `context/`, `lib/`, `types/`).

---

## Setup Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Firebase configuration:**
   - In AI Studio, `firebase-applet-config.json` is automatically provisioned.
   - For standalone/local setups, copy `.env.example` to `.env` and populate your Firebase Web SDK configuration values (or supply `firebase-applet-config.json`).
3. **Enable Email/Password Authentication in Firebase Console:**
   - Open **Firebase Console → Authentication → Sign-in method**.
   - Enable **Email/Password** so sign-up, login, email verification, and password reset work.
4. **Deploy Firestore rules and composite indexes:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## Creating the First Admin

Roles are stored in `users/{uid}` and users cannot modify their own `role` field.

1. Sign up in the app with your email and verify your email address (which creates `users/{uid}` with `role: "contributor"`).
2. Open **Firebase Console → Firestore Database → `users` collection**.
3. Locate your user document (`users/{uid}`) and manually change `role` from `"contributor"` to `"admin"`.
4. Refresh the app to access the **Admin** and **Moderation** pages. (Admins can also promote other users from the **Admin** page.)

---

## Seeding Sample Data

Ensure your admin account is created and verified, then run:

```bash
SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_PASSWORD="your-password" npm run seed
```

All 8 seeded opportunities are clearly labeled `SAMPLE` in their titles and link only to `https://www.chevening.org`, `https://www.unv.org`, `https://www.psc.go.ug`, `https://www.mak.ac.ug`, and `https://reliefweb.int/jobs`.

---

## Running Tests & Linting

- **TypeScript type-check:**
  ```bash
  npm run lint
  ```
- **Firestore security rules static lint:**
  ```bash
  npm run lint:rules
  ```
- **Client validation unit tests:**
  ```bash
  npm test
  ```
- **Firestore security rules tests (requires Java 11+ and Firebase Emulator Suite):**
  ```bash
  npm run test:rules
  ```

---

## Deploying

1. Build the production bundle:
   ```bash
   npm run build
   ```
2. Deploy rules, indexes, and hosting:
   ```bash
   firebase deploy
   ```

---

## Known TODOs

- **Scheduled expiry Cloud Function (`scripts/scheduledExpiry.todo.ts`):** Deploy a scheduled Cloud Function (requires Firebase Blaze plan) to flip past-deadline `published` records to `status: "expired"`. Currently, expired listings are filtered out directly in the Home page Firestore query (`deadline >= startOfToday`).
- **Deadline reminders:** `savedOpportunities` bookmarks are active now; email/push deadline reminders are planned for a later phase.
- **Legal review:** Privacy Policy (`/privacy`) and Terms of Use (`/terms`) are placeholder drafts pending legal review.

---

## Launch Readiness Checklist

### Complete
- [x] Firestore schema blueprint and hardened security rules (`firestore.rules`)
- [x] Rules ESLint verification (`@firebase/eslint-plugin-security-rules`) and Emulator unit test suite (`firestore.rules.test.ts`)
- [x] Email/Password Sign up, Sign in (non-enumerating errors), Forgot password, and Email verification enforcement
- [x] Public Home browsing (search, type filter buttons, Videos/Listings/Combined switch, soonest-deadline sort, active-deadline filter + Show expired toggle)
- [x] Public Opportunity Detail (`/opportunity/:id`) with YouTube embed, official link, and Save toggle
- [x] Contributor Submit form (with `https://` check, 400-char summary limit, and fee warning) + My Submissions (withdraw pending)
- [x] Moderator/Admin queue (Approve, Request changes, Reject with required reason, Edit, Remove, fee keyword alerts, atomic `auditLog` writes)
- [x] Admin panel (user role management + organization verification)
- [x] Account page (display name, password change, JSON export, confirmed deletion) + Draft Privacy & Terms pages
- [x] Sample seed script (`scripts/seed.ts`)

### Must Be Completed Before Public Launch
- [ ] Enable **Email/Password** sign-in in Firebase Console and verify email templates / authorized domains.
- [ ] Manually set the first `admin` document in Firestore (`users/{uid}`).
- [ ] Run `npm run test:rules` in CI/local environment with Java + Firebase Emulator Suite to verify every rule test passes live.
- [ ] Deploy `firestore.indexes.json` (`firebase deploy --only firestore:indexes`) so compound queries run without fallback.
- [ ] Review and harden `firestore.rules` (for example, removing or restricting any bootstrap admin email fallback before production).
- [ ] Complete legal review of Privacy Policy, Terms of Use, data retention periods, and deleted-user content handling.
- [ ] (Optional/Blaze) Deploy the scheduled expiry Cloud Function (`scripts/scheduledExpiry.todo.ts`).
