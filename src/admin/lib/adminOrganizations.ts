import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { FIELD_LIMITS, isValidHttpsUrl, PATTERNS } from '../../lib/validation';
import type { OrganizationWithContact } from '../../types/models';

export interface AdminOrganizationInput {
  name: string;
  website: string;
  country: string;
  contactEmail: string;
  verified: boolean;
}

export function validateOrganizationInput(input: AdminOrganizationInput): string | null {
  const name = input.name.trim();
  const website = input.website.trim();
  const country = input.country.trim();
  const contactEmail = input.contactEmail.trim();

  if (name.length < FIELD_LIMITS.ORG_NAME_MIN || name.length > FIELD_LIMITS.ORG_NAME_MAX) {
    return `Organization name must be between ${FIELD_LIMITS.ORG_NAME_MIN} and ${FIELD_LIMITS.ORG_NAME_MAX} characters.`;
  }
  if (
    !isValidHttpsUrl(website) ||
    website.length < FIELD_LIMITS.ORG_WEBSITE_MIN ||
    website.length > FIELD_LIMITS.ORG_WEBSITE_MAX
  ) {
    return `Website must start with https:// and be between ${FIELD_LIMITS.ORG_WEBSITE_MIN} and ${FIELD_LIMITS.ORG_WEBSITE_MAX} characters.`;
  }
  if (country.length > FIELD_LIMITS.ORG_COUNTRY_MAX) {
    return `Country must be ${FIELD_LIMITS.ORG_COUNTRY_MAX} characters or fewer.`;
  }
  if (
    contactEmail !== '' &&
    (!PATTERNS.EMAIL.test(contactEmail) || contactEmail.length > FIELD_LIMITS.ORG_CONTACT_EMAIL_MAX)
  ) {
    return 'Contact email must be a valid email address.';
  }

  return null;
}

export async function fetchAdminOrganizationsWithContacts(): Promise<OrganizationWithContact[]> {
  const path = 'organizations';
  try {
    const snap = await getDocs(collection(db, path));
    const orgs = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        website: String(data.website ?? ''),
        country: data.country ? String(data.country) : '',
        verified: Boolean(data.verified),
        createdAt: data.createdAt as Timestamp,
        updatedAt: data.updatedAt as Timestamp | undefined,
      };
    });

    const withContacts = await Promise.all(
      orgs.map(async (org) => {
        try {
          const contactSnap = await getDoc(
            doc(db, 'organizations', org.id, 'private', 'contact')
          );
          const contactEmail = contactSnap.exists()
            ? String(contactSnap.data()?.contactEmail ?? '')
            : '';
          return { ...org, contactEmail };
        } catch {
          return { ...org, contactEmail: '' };
        }
      })
    );

    return withContacts.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrganizationAsAdmin(params: {
  input: AdminOrganizationInput;
  adminUid: string;
  adminName: string;
}): Promise<string> {
  const { input, adminUid, adminName } = params;
  const validationError = validateOrganizationInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanName = input.name.trim();
  const cleanWebsite = input.website.trim();
  const cleanCountry = input.country.trim();
  const cleanEmail = input.contactEmail.trim();

  const orgRef = doc(collection(db, 'organizations'));
  const batch = writeBatch(db);

  batch.set(orgRef, {
    name: cleanName,
    website: cleanWebsite,
    country: cleanCountry,
    verified: Boolean(input.verified),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (cleanEmail) {
    batch.set(doc(db, 'organizations', orgRef.id, 'private', 'contact'), {
      contactEmail: cleanEmail,
      updatedAt: serverTimestamp(),
    });
  }

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    actorName: adminName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: 'create_org',
    targetId: orgRef.id,
    targetTitle: cleanName.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: input.verified
      ? `Created and verified organization "${cleanName}"`
      : `Created organization "${cleanName}"`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return orgRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organizations/${orgRef.id}`);
  }
}

export async function updateOrganizationAsAdmin(params: {
  existing: OrganizationWithContact;
  input: AdminOrganizationInput;
  adminUid: string;
  adminName: string;
}): Promise<void> {
  const { existing, input, adminUid, adminName } = params;
  const validationError = validateOrganizationInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanName = input.name.trim();
  const cleanWebsite = input.website.trim();
  const cleanCountry = input.country.trim();
  const cleanEmail = input.contactEmail.trim();

  const orgPath = `organizations/${existing.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'organizations', existing.id), {
    name: cleanName,
    website: cleanWebsite,
    country: cleanCountry,
    verified: Boolean(input.verified),
    updatedAt: serverTimestamp(),
  });

  const existingEmail = (existing.contactEmail ?? '').trim();
  if (cleanEmail !== existingEmail) {
    batch.set(doc(db, 'organizations', existing.id, 'private', 'contact'), {
      contactEmail: cleanEmail,
      updatedAt: serverTimestamp(),
    });
  }

  const verifiedChanged = existing.verified !== Boolean(input.verified);
  const detailsChanged =
    existing.name !== cleanName ||
    existing.website !== cleanWebsite ||
    (existing.country ?? '') !== cleanCountry ||
    existingEmail !== cleanEmail;

  const action = verifiedChanged && !detailsChanged ? 'verify_org' : 'edit_org';
  const reason = verifiedChanged
    ? input.verified
      ? `Updated "${cleanName}" and marked verified`
      : `Updated "${cleanName}" and removed verification`
    : `Updated organization "${cleanName}"`;

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    actorName: adminName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action,
    targetId: existing.id,
    targetTitle: cleanName.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orgPath);
  }
}

export async function toggleOrganizationVerifiedAsAdmin(params: {
  organization: OrganizationWithContact;
  nextVerified: boolean;
  adminUid: string;
  adminName: string;
}): Promise<void> {
  const { organization, nextVerified, adminUid, adminName } = params;
  const orgPath = `organizations/${organization.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'organizations', organization.id), {
    verified: nextVerified,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    actorName: adminName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: 'verify_org',
    targetId: organization.id,
    targetTitle: organization.name.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: nextVerified
      ? `Marked organization "${organization.name}" as verified`
      : `Marked organization "${organization.name}" as unverified`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orgPath);
  }
}
