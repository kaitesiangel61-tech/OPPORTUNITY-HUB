# Opportunity Hub & Opportunity Hub Admin — Security Specification

## 1. Data Invariants
1. **Verified Identity for All Writes & Admin Reads:** Every write across `users`, `organizations`, `organizations/*/private`, `opportunities`, `savedOpportunities`, and `auditLog`—as well as every moderator/admin read—requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Role Isolation & No Self-Role Changes:** On `users/{uid}` creation, non-admin users can only create their profile with `role == 'contributor'`. Users can update their own `displayName` (and `updatedAt`), never their `role`. Only an `admin` can update another user's `role`; **a user cannot change their own role** (`userId != request.auth.uid` whenever `role` changes).
3. **Public vs. Staff-Only Opportunities:** Unauthenticated visitors and other contributors can only read `opportunities` with `status == 'published'`. Contributors can read their own submissions (`submittedBy == uid`). Only verified `moderator` and `admin` users can read the full `opportunities` collection (`pending`, `needs_changes`, `published`, `rejected`, `removed`, `expired`).
4. **Contributor vs. Staff Opportunity Creation:** Verified contributors can only create `opportunities` with `status == 'pending'`, `submittedBy == request.auth.uid`, `reviewedBy == null`, `rejectionReason == null`, `publishedAt == null`, `officialLink` starting with `https://`, `summary.size() <= 400`, and `importedFrom == 'submission'` (if set). Moderators and admins can create `pending` entries (`manual` draft or `csv` bulk import) or publish `manual` single entries directly (`status == 'published'`) only when `source.name` (>= 2 chars) and `source.dateChecked` (`YYYY-MM-DD`) are provided.
5. **Review, Publishing, Removal & Expiry Rules:** Only moderators and admins can `update` opportunities. Moving any listing to `status == 'published'` requires `source.name` (>= 2 chars) and `source.dateChecked` (`YYYY-MM-DD`). Moving to `needs_changes`, `rejected`, or `removed` requires `rejectionReason` (>= 3 chars). Removed listings remain stored (`status == 'removed'`), never deleted by moderators.
6. **Immutable Audit Trail:** Only moderators and admins can create `auditLog` entries (`actorId == request.auth.uid`, `createdAt == request.time`). Updates and deletes are always denied for everyone, including admins.
7. **Admin-Only Organizations & Staff-Only Contact Email:** Public `organizations` documents (`name`, `website`, `country`, `verified`) are publicly readable and writable only by `admin`. Internal `contactEmail` is stored under `organizations/{orgId}/private/contact`, enforces parent existence (`existsAfter`), is readable only by `moderator` and `admin`, and is writable only by `admin`.
8. **User-Scoped Bookmarks:** `savedOpportunities/{uid}_{opportunityId}` documents can only be read, created, or deleted by the matching `uid`, and must reference an existing opportunity.

## 2. Adversarial Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of pending opportunity:** Visitor (`auth == null`) calls `get` or `list` on `status: 'pending'`.
2. **Cross-user read of pending opportunity:** Contributor B attempts `get` on Contributor A's `status: 'pending'` opportunity.
3. **Unverified email submission:** Signed-in user with `email_verified: false` attempts to `create` an opportunity.
4. **Contributor auto-publish bypass on create:** Verified contributor attempts to `create` an opportunity with `status: 'published'`.
5. **Contributor publish attempt on update:** Verified contributor attempts to `update` a pending opportunity to `status: 'published'`.
6. **Approve without verified source:** Moderator attempts to `update` a pending opportunity to `status: 'published'` with empty `source.name` or missing `source.dateChecked`.
7. **Remove without reason:** Moderator attempts to `update` a published opportunity to `status: 'removed'` without a `rejectionReason` >= 3 chars.
8. **Moderator role escalation / change:** Verified moderator attempts to `update` any `users/{uid}` `role` field.
9. **Admin self-role change:** Verified admin attempts to `update` their own `users/{adminUid}` document to change `role`.
10. **Moderator organization write / verification:** Verified moderator attempts to `create` or `update` `organizations/{id}` (`verified: true`) or `organizations/{id}/private/contact`.
11. **Public read of organization private contactEmail:** Visitor or verified contributor attempts to `get` or `list` `organizations/{id}/private/contact`.
12. **Audit log tampering / non-staff creation:** Contributor attempts to `create` an `auditLog` entry, or an admin attempts to `update` or `delete` an existing `auditLog` entry.
13. **Email spoofing without verification:** Signed-in user with admin email claim but `email_verified: false` attempts an admin write.
14. **Shadow field / ID poisoning:** Any user injects an unexpected key (e.g. `isAdmin: true`) or oversized string on `create` or `update`.
