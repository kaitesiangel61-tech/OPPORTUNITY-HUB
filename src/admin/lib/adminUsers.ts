import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { FIELD_LIMITS } from '../../lib/validation';
import type { UserProfile, UserRole } from '../../types/models';

export const ALLOWED_USER_ROLES: readonly UserRole[] = [
  'visitor',
  'contributor',
  'moderator',
  'admin',
];

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          displayName: String(data.displayName ?? ''),
          email: data.email ? String(data.email) : undefined,
          role: (data.role as UserRole) || 'contributor',
          createdAt: data.createdAt as Timestamp,
          updatedAt: data.updatedAt as Timestamp | undefined,
        };
      })
      .sort((a, b) => {
        const labelA = (a.displayName || a.email || a.uid).toLowerCase();
        const labelB = (b.displayName || b.email || b.uid).toLowerCase();
        return labelA.localeCompare(labelB);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleAsAdmin(params: {
  targetUser: UserProfile;
  nextRole: UserRole;
  adminUid: string;
  adminName: string;
  reason?: string;
}): Promise<void> {
  const { targetUser, nextRole, adminUid, adminName, reason } = params;

  if (targetUser.uid === adminUid) {
    throw new Error('You cannot change your own role.');
  }

  if (!ALLOWED_USER_ROLES.includes(nextRole)) {
    throw new Error('Invalid user role selected.');
  }

  if (targetUser.role === nextRole) {
    return;
  }

  const userPath = `users/${targetUser.uid}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'users', targetUser.uid), {
    role: nextRole,
    updatedAt: serverTimestamp(),
  });

  const targetLabel =
    targetUser.displayName || targetUser.email || targetUser.uid;
  const cleanReason =
    (reason ?? '').trim().slice(0, FIELD_LIMITS.REASON_MAX) ||
    `Changed role for ${targetLabel} from ${targetUser.role} to ${nextRole}`;

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: adminUid,
    actorName: adminName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: 'role_change',
    targetId: targetUser.uid,
    targetTitle: targetLabel.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}
