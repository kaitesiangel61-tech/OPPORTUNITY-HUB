import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Opportunity,
  OpportunityType,
  Organization,
  RemoteParticipationMode,
} from '../types/models';

export function getStartOfTodayTimestamp(): Timestamp {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Timestamp.fromDate(now);
}

export function isDeadlineExpired(deadline: Timestamp | null | undefined): boolean {
  if (!deadline) return false;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return deadline.toDate().getTime() < startOfToday.getTime();
}

export function formatDeadline(deadline: Timestamp | null | undefined): string {
  if (!deadline) return 'No deadline';
  return deadline.toDate().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatOpportunityType(type: Opportunity['type']): string {
  switch (type) {
    case 'education':
      return 'Education';
    case 'work':
      return 'Work';
    case 'internships':
      return 'Internships';
  }
}

export function resolveRemoteMode(input: {
  remoteMode?: RemoteParticipationMode;
  isRemote?: boolean;
}): RemoteParticipationMode {
  if (input.remoteMode === 'onsite' || input.remoteMode === 'remote' || input.remoteMode === 'both') {
    return input.remoteMode;
  }
  return input.isRemote ? 'remote' : 'onsite';
}

export function remoteModeToIsRemote(mode: RemoteParticipationMode): boolean {
  return mode === 'remote' || mode === 'both';
}

export function formatRemoteParticipation(
  input: RemoteParticipationMode | { remoteMode?: RemoteParticipationMode; isRemote?: boolean }
): string {
  const mode = typeof input === 'string' ? input : resolveRemoteMode(input);
  switch (mode) {
    case 'onsite':
      return 'On-site';
    case 'remote':
      return 'Remote';
    case 'both':
      return 'Both (On-site & Remote)';
  }
}

function mapOpportunityDoc(id: string, data: Record<string, unknown>): Opportunity {
  const rawSource = data.source as Record<string, unknown> | undefined;
  const isRemote = Boolean(data.isRemote);
  const rawRemoteMode = data.remoteMode;
  const remoteMode: RemoteParticipationMode =
    rawRemoteMode === 'onsite' || rawRemoteMode === 'remote' || rawRemoteMode === 'both'
      ? rawRemoteMode
      : isRemote
      ? 'remote'
      : 'onsite';

  return {
    id,
    title: String(data.title ?? ''),
    type: (data.type as Opportunity['type']) || 'education',
    location: String(data.location ?? ''),
    country: String(data.country ?? ''),
    isRemote,
    remoteMode,
    deadline: data.deadline as Timestamp,
    eligibility: String(data.eligibility ?? ''),
    summary: String(data.summary ?? ''),
    officialLink: String(data.officialLink ?? ''),
    videoUrl: String(data.videoUrl ?? ''),
    organizationName: String(data.organizationName ?? ''),
    organizationId: data.organizationId ? String(data.organizationId) : null,
    source: rawSource
      ? {
          name: String(rawSource.name ?? ''),
          url: String(rawSource.url ?? ''),
          dateChecked: String(rawSource.dateChecked ?? ''),
        }
      : undefined,
    importedFrom: (data.importedFrom as Opportunity['importedFrom']) ?? undefined,
    status: (data.status as Opportunity['status']) || 'pending',
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : null,
    submittedBy: String(data.submittedBy ?? ''),
    reviewedBy: data.reviewedBy ? String(data.reviewedBy) : null,
    publishedAt: (data.publishedAt as Timestamp) ?? null,
    createdAt: data.createdAt as Timestamp,
    updatedAt: data.updatedAt as Timestamp,
  };
}

/**
 * Fetches published opportunities ordered by deadline (soonest first).
 * When showExpired is false, filters expired items in the Firestore query.
 * Falls back gracefully if composite index deployment is pending.
 */
export async function fetchPublishedOpportunities(showExpired: boolean): Promise<Opportunity[]> {
  const path = 'opportunities';
  const colRef = collection(db, path);
  const todayTs = getStartOfTodayTimestamp();

  const primaryQuery = showExpired
    ? query(colRef, where('status', '==', 'published'), orderBy('deadline', 'asc'))
    : query(
        colRef,
        where('status', '==', 'published'),
        where('deadline', '>=', todayTs),
        orderBy('deadline', 'asc')
      );

  try {
    const snap = await getDocs(primaryQuery);
    return snap.docs.map((d) => mapOpportunityDoc(d.id, d.data()));
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'failed-precondition') {
      try {
        const fallbackSnap = await getDocs(query(colRef, where('status', '==', 'published')));
        const all = fallbackSnap.docs.map((d) => mapOpportunityDoc(d.id, d.data()));
        const filtered = showExpired ? all : all.filter((item) => !isDeadlineExpired(item.deadline));
        return filtered.sort((a, b) => a.deadline.toMillis() - b.deadline.toMillis());
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOpportunityById(id: string): Promise<Opportunity | null> {
  const path = `opportunities/${id}`;
  try {
    const snap = await getDoc(doc(db, 'opportunities', id));
    if (!snap.exists()) return null;
    return mapOpportunityDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchOrganizationsMap(): Promise<Record<string, Organization>> {
  const path = 'organizations';
  try {
    const snap = await getDocs(collection(db, path));
    const map: Record<string, Organization> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      map[d.id] = {
        id: d.id,
        name: String(data.name ?? ''),
        website: String(data.website ?? ''),
        country: data.country ? String(data.country) : undefined,
        verified: Boolean(data.verified),
        createdAt: data.createdAt as Timestamp,
        updatedAt: data.updatedAt as Timestamp | undefined,
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeSavedOpportunityIds(
  uid: string,
  onChange: (ids: Set<string>) => void
): () => void {
  const path = 'savedOpportunities';
  const q = query(collection(db, path), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      snapshot.docs.forEach((d) => {
        const oppId = d.data().opportunityId;
        if (typeof oppId === 'string') {
          ids.add(oppId);
        }
      });
      onChange(ids);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function toggleSavedOpportunity(
  uid: string,
  opportunityId: string,
  currentlySaved: boolean
): Promise<void> {
  const savedId = `${uid}_${opportunityId}`;
  const path = `savedOpportunities/${savedId}`;
  try {
    if (currentlySaved) {
      await deleteDoc(doc(db, 'savedOpportunities', savedId));
    } else {
      await setDoc(doc(db, 'savedOpportunities', savedId), {
        uid,
        opportunityId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, currentlySaved ? OperationType.DELETE : OperationType.CREATE, path);
  }
}

export interface NewOpportunityInput {
  title: string;
  type: OpportunityType;
  location: string;
  country: string;
  isRemote: boolean;
  remoteMode: RemoteParticipationMode;
  deadlineDate: string; // YYYY-MM-DD
  eligibility: string;
  summary: string;
  officialLink: string;
  videoUrl: string;
  organizationName: string;
  organizationId: string | null;
}

export async function createOpportunitySubmission(
  uid: string,
  input: NewOpportunityInput
): Promise<string> {
  const path = 'opportunities';
  const deadlineObj = new Date(`${input.deadlineDate}T23:59:59`);
  const remoteMode = resolveRemoteMode(input);

  try {
    const docRef = await addDoc(collection(db, path), {
      title: input.title.trim(),
      type: input.type,
      location: input.location.trim(),
      country: input.country.trim(),
      isRemote: remoteModeToIsRemote(remoteMode),
      remoteMode,
      deadline: Timestamp.fromDate(deadlineObj),
      eligibility: input.eligibility.trim(),
      summary: input.summary.trim(),
      officialLink: input.officialLink.trim(),
      videoUrl: input.videoUrl.trim(),
      organizationName: input.organizationName.trim(),
      organizationId: input.organizationId || null,
      source: {
        name: '',
        url: '',
        dateChecked: '',
      },
      importedFrom: 'submission',
      status: 'pending',
      rejectionReason: null,
      submittedBy: uid,
      reviewedBy: null,
      publishedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSubmissions(uid: string): Promise<Opportunity[]> {
  const path = 'opportunities';
  const colRef = collection(db, path);
  const primary = query(colRef, where('submittedBy', '==', uid), orderBy('createdAt', 'desc'));

  try {
    const snap = await getDocs(primary);
    return snap.docs.map((d) => mapOpportunityDoc(d.id, d.data()));
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'failed-precondition') {
      try {
        const fallbackSnap = await getDocs(query(colRef, where('submittedBy', '==', uid)));
        return fallbackSnap.docs
          .map((d) => mapOpportunityDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function withdrawPendingSubmission(opportunityId: string): Promise<void> {
  const path = `opportunities/${opportunityId}`;
  try {
    await deleteDoc(doc(db, 'opportunities', opportunityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export { mapOpportunityDoc };
