import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { FIELD_LIMITS, isValidHttpsUrl } from './validation';
import type { Organization, UserProfile, UserRole } from '../types/models';

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          displayName: String(data.displayName ?? 'Member'),
          email: data.email ? String(data.email) : undefined,
          role: (data.role as UserRole) || 'contributor',
          createdAt: data.createdAt as Timestamp,
          updatedAt: data.updatedAt as Timestamp | undefined,
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleAsAdmin(
  targetUid: string,
  newRole: UserRole,
  adminUid: string
): Promise<void> {
  const userPath = `users/${targetUid}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'users', targetUid), {
    role: newRole,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    action: 'role_change',
    targetId: targetUid,
    reason: `Changed role to ${newRole}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function fetchAllOrganizations(): Promise<Organization[]> {
  const path = 'organizations';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          website: String(data.website ?? ''),
          verified: Boolean(data.verified),
          createdAt: data.createdAt as Timestamp,
          updatedAt: data.updatedAt as Timestamp | undefined,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrganizationAsAdmin(
  adminUid: string,
  name: string,
  website: string,
  verified: boolean
): Promise<string> {
  const cleanName = name.trim();
  const cleanWebsite = website.trim();

  if (cleanName.length < FIELD_LIMITS.ORG_NAME_MIN || cleanName.length > FIELD_LIMITS.ORG_NAME_MAX) {
    throw new Error(
      `Organization name must be between ${FIELD_LIMITS.ORG_NAME_MIN} and ${FIELD_LIMITS.ORG_NAME_MAX} characters.`
    );
  }
  if (!isValidHttpsUrl(cleanWebsite) || cleanWebsite.length > FIELD_LIMITS.ORG_WEBSITE_MAX) {
    throw new Error('Organization website must start with https://.');
  }

  const orgRef = doc(collection(db, 'organizations'));
  const batch = writeBatch(db);

  batch.set(orgRef, {
    name: cleanName,
    website: cleanWebsite,
    verified,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    action: 'verify_org',
    targetId: orgRef.id,
    reason: verified ? `Created and verified organization "${cleanName}"` : `Added organization "${cleanName}"`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return orgRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organizations/${orgRef.id}`);
  }
}

export async function toggleOrganizationVerified(
  org: Organization,
  verified: boolean,
  adminUid: string
): Promise<void> {
  const path = `organizations/${org.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'organizations', org.id), {
    verified,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    action: 'verify_org',
    targetId: org.id,
    reason: verified ? `Marked "${org.name}" as verified` : `Removed verification for "${org.name}"`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
