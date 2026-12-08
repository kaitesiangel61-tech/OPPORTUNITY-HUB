import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { AuditAction, AuditLogEntry } from '../../types/models';

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  create: 'Created draft',
  approve: 'Approved / Published',
  request_changes: 'Requested changes',
  reject: 'Rejected listing',
  remove: 'Removed listing',
  edit: 'Edited listing',
  expire: 'Marked expired',
  bulk_import: 'CSV bulk import',
  role_change: 'Changed user role',
  verify_org: 'Org verification',
  create_org: 'Created organization',
  edit_org: 'Edited organization',
};

export function formatAuditActionLabel(action: AuditAction): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

function mapAuditDoc(id: string, data: Record<string, unknown>): AuditLogEntry {
  return {
    id,
    actorId: String(data.actorId ?? ''),
    actorName: data.actorName ? String(data.actorName) : undefined,
    action: data.action as AuditAction,
    targetId: String(data.targetId ?? ''),
    targetTitle: data.targetTitle ? String(data.targetTitle) : undefined,
    reason: String(data.reason ?? ''),
    fileName: data.fileName ? String(data.fileName) : undefined,
    rowCount: typeof data.rowCount === 'number' ? data.rowCount : undefined,
    createdAt: data.createdAt as Timestamp,
  };
}

export async function fetchAuditLogEntries(maxItems = 500): Promise<AuditLogEntry[]> {
  const path = 'auditLog';
  const colRef = collection(db, path);

  try {
    const snap = await getDocs(query(colRef, orderBy('createdAt', 'desc'), limit(maxItems)));
    return snap.docs.map((d) => mapAuditDoc(d.id, d.data()));
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'failed-precondition') {
      try {
        const fallbackSnap = await getDocs(colRef);
        return fallbackSnap.docs
          .map((d) => mapAuditDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
          .slice(0, maxItems);
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
