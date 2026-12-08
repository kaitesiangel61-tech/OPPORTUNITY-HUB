import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { mapOpportunityDoc, remoteModeToIsRemote, resolveRemoteMode } from './opportunities';
import { FIELD_LIMITS } from './validation';
import type {
  AuditLogEntry,
  Opportunity,
  OpportunityStatus,
  OpportunityType,
  RemoteParticipationMode,
} from '../types/models';

export async function fetchModerationOpportunities(
  statusFilter: OpportunityStatus | 'all_queue'
): Promise<Opportunity[]> {
  const path = 'opportunities';
  const colRef = collection(db, path);

  try {
    if (statusFilter === 'all_queue') {
      const snap = await getDocs(query(colRef, where('status', 'in', ['pending', 'needs_changes'])));
      return snap.docs
        .map((d) => mapOpportunityDoc(d.id, d.data()))
        .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
    }

    const snap = await getDocs(query(colRef, where('status', '==', statusFilter)));
    return snap.docs
      .map((d) => mapOpportunityDoc(d.id, d.data()))
      .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentAuditLogs(maxItems = 50): Promise<AuditLogEntry[]> {
  const path = 'auditLog';
  const colRef = collection(db, path);
  try {
    const snap = await getDocs(query(colRef, orderBy('createdAt', 'desc'), limit(maxItems)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorId: String(data.actorId ?? ''),
        actorName: data.actorName ? String(data.actorName) : undefined,
        action: data.action as AuditLogEntry['action'],
        targetId: String(data.targetId ?? ''),
        targetTitle: data.targetTitle ? String(data.targetTitle) : undefined,
        reason: String(data.reason ?? ''),
        fileName: data.fileName ? String(data.fileName) : undefined,
        rowCount: typeof data.rowCount === 'number' ? data.rowCount : undefined,
        createdAt: data.createdAt as Timestamp,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveOpportunity(
  opportunity: Opportunity,
  moderatorUid: string,
  note = 'Approved for publication'
): Promise<void> {
  const oppPath = `opportunities/${opportunity.id}`;
  const batch = writeBatch(db);

  const todayIso = new Date().toISOString().slice(0, 10);
  const resolvedSource = {
    name:
      opportunity.source?.name?.trim() ||
      opportunity.organizationName?.trim() ||
      'Official listing page',
    url: opportunity.source?.url?.trim() || opportunity.officialLink,
    dateChecked: opportunity.source?.dateChecked?.trim() || todayIso,
  };

  batch.update(doc(db, 'opportunities', opportunity.id), {
    status: 'published',
    source: resolvedSource,
    rejectionReason: null,
    reviewedBy: moderatorUid,
    publishedAt: opportunity.publishedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: moderatorUid,
    action: 'approve',
    targetId: opportunity.id,
    reason: note.trim().slice(0, FIELD_LIMITS.REASON_MAX),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export async function requestChangesOrRejectOpportunity(
  opportunityId: string,
  moderatorUid: string,
  decision: 'needs_changes' | 'rejected',
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, FIELD_LIMITS.REASON_MAX);
  if (cleanReason.length < FIELD_LIMITS.REASON_MIN) {
    throw new Error('A reason of at least 3 characters is required.');
  }

  const oppPath = `opportunities/${opportunityId}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunityId), {
    status: decision,
    rejectionReason: cleanReason,
    reviewedBy: moderatorUid,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: moderatorUid,
    action: decision === 'needs_changes' ? 'request_changes' : 'reject',
    targetId: opportunityId,
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export async function removeOpportunity(
  opportunityId: string,
  moderatorUid: string,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, FIELD_LIMITS.REASON_MAX) || 'Removed by moderator';
  const oppPath = `opportunities/${opportunityId}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunityId), {
    status: 'removed',
    rejectionReason: cleanReason,
    reviewedBy: moderatorUid,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: moderatorUid,
    action: 'remove',
    targetId: opportunityId,
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export interface ModeratorEditInput {
  title: string;
  type: OpportunityType;
  location: string;
  country: string;
  isRemote: boolean;
  remoteMode: RemoteParticipationMode;
  deadlineDate: string;
  eligibility: string;
  summary: string;
  officialLink: string;
  videoUrl: string;
  organizationName: string;
}

export async function editOpportunityAsModerator(
  opportunity: Opportunity,
  moderatorUid: string,
  edits: ModeratorEditInput,
  auditReason = 'Updated listing details'
): Promise<void> {
  const oppPath = `opportunities/${opportunity.id}`;
  const deadlineObj = new Date(`${edits.deadlineDate}T23:59:59`);
  const remoteMode = resolveRemoteMode(edits);
  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunity.id), {
    title: edits.title.trim(),
    type: edits.type,
    location: edits.location.trim(),
    country: edits.country.trim(),
    isRemote: remoteModeToIsRemote(remoteMode),
    remoteMode,
    deadline: Timestamp.fromDate(deadlineObj),
    eligibility: edits.eligibility.trim(),
    summary: edits.summary.trim(),
    officialLink: edits.officialLink.trim(),
    videoUrl: edits.videoUrl.trim(),
    organizationName: edits.organizationName.trim(),
    reviewedBy: moderatorUid,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: moderatorUid,
    action: 'edit',
    targetId: opportunity.id,
    reason: auditReason.trim().slice(0, FIELD_LIMITS.REASON_MAX),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}
