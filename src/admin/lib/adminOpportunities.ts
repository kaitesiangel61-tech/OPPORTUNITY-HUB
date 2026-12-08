import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  mapOpportunityDoc,
  remoteModeToIsRemote,
  resolveRemoteMode,
} from '../../lib/opportunities';
import {
  FIELD_LIMITS,
  hasVerifiedSourceFields,
  isValidHttpsUrl,
  isValidIsoCalendarDate,
  PATTERNS,
} from '../../lib/validation';
import type {
  Opportunity,
  OpportunitySource,
  OpportunityType,
  Organization,
  RemoteParticipationMode,
} from '../../types/models';

export interface DashboardCounts {
  pending: number;
  published: number;
  needsChanges: number;
  expired: number;
  rejected: number;
  removed: number;
}

export async function fetchAllOpportunitiesForStaff(): Promise<Opportunity[]> {
  const path = 'opportunities';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => mapOpportunityDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminOrganizations(): Promise<Organization[]> {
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
          country: data.country ? String(data.country) : undefined,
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

export function computeDashboardCounts(items: Opportunity[]): DashboardCounts {
  const counts: DashboardCounts = {
    pending: 0,
    published: 0,
    needsChanges: 0,
    expired: 0,
    rejected: 0,
    removed: 0,
  };

  for (const item of items) {
    switch (item.status) {
      case 'pending':
        counts.pending += 1;
        break;
      case 'published':
        counts.published += 1;
        break;
      case 'needs_changes':
        counts.needsChanges += 1;
        break;
      case 'expired':
        counts.expired += 1;
        break;
      case 'rejected':
        counts.rejected += 1;
        break;
      case 'removed':
        counts.removed += 1;
        break;
    }
  }
  return counts;
}

export function getExpiringWithinDays(items: Opportunity[], days = 14): Opportunity[] {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endWindow = new Date(startOfToday);
  endWindow.setDate(endWindow.getDate() + days);
  endWindow.setHours(23, 59, 59, 999);

  const minMs = startOfToday.getTime();
  const maxMs = endWindow.getTime();

  return items
    .filter((item) => {
      if (item.status === 'removed' || item.status === 'rejected' || item.status === 'expired') {
        return false;
      }
      const ms = item.deadline?.toMillis?.() ?? 0;
      return ms >= minMs && ms <= maxMs;
    })
    .sort((a, b) => a.deadline.toMillis() - b.deadline.toMillis());
}

export interface NewOrgInlineInput {
  name: string;
  website: string;
  country: string;
  contactEmail: string;
  verified: boolean;
}

export interface SingleOpportunityInput {
  title: string;
  organizationId: string | null;
  organizationName: string;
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
  source: OpportunitySource;
}

export function validateSingleOpportunityInput(
  input: SingleOpportunityInput,
  mode: 'draft' | 'publish'
): string | null {
  const title = input.title.trim();
  const location = input.location.trim();
  const country = input.country.trim();
  const eligibility = input.eligibility.trim();
  const summary = input.summary.trim();
  const officialLink = input.officialLink.trim();
  const videoUrl = input.videoUrl.trim();
  const orgName = input.organizationName.trim();
  const srcName = input.source.name.trim();
  const srcUrl = input.source.url.trim();
  const srcDate = input.source.dateChecked.trim();

  if (title.length < FIELD_LIMITS.OPP_TITLE_MIN || title.length > FIELD_LIMITS.OPP_TITLE_MAX) {
    return `Title must be between ${FIELD_LIMITS.OPP_TITLE_MIN} and ${FIELD_LIMITS.OPP_TITLE_MAX} characters.`;
  }
  if (!['education', 'work', 'internships'].includes(input.type)) {
    return 'Please select a valid opportunity type.';
  }
  if (orgName.length > FIELD_LIMITS.OPP_ORG_NAME_MAX) {
    return `Organization name must be ${FIELD_LIMITS.OPP_ORG_NAME_MAX} characters or fewer.`;
  }
  if (
    location.length < FIELD_LIMITS.OPP_LOCATION_MIN ||
    location.length > FIELD_LIMITS.OPP_LOCATION_MAX
  ) {
    return `Location must be between ${FIELD_LIMITS.OPP_LOCATION_MIN} and ${FIELD_LIMITS.OPP_LOCATION_MAX} characters.`;
  }
  if (
    country.length < FIELD_LIMITS.OPP_COUNTRY_MIN ||
    country.length > FIELD_LIMITS.OPP_COUNTRY_MAX
  ) {
    return `Country must be between ${FIELD_LIMITS.OPP_COUNTRY_MIN} and ${FIELD_LIMITS.OPP_COUNTRY_MAX} characters.`;
  }
  if (!isValidIsoCalendarDate(input.deadlineDate)) {
    return 'Please enter a valid deadline date (YYYY-MM-DD).';
  }
  if (
    eligibility.length < FIELD_LIMITS.OPP_ELIGIBILITY_MIN ||
    eligibility.length > FIELD_LIMITS.OPP_ELIGIBILITY_MAX
  ) {
    return `Eligibility must be between ${FIELD_LIMITS.OPP_ELIGIBILITY_MIN} and ${FIELD_LIMITS.OPP_ELIGIBILITY_MAX} characters.`;
  }
  if (
    summary.length < FIELD_LIMITS.OPP_SUMMARY_MIN ||
    summary.length > FIELD_LIMITS.OPP_SUMMARY_MAX
  ) {
    return `Summary must be between ${FIELD_LIMITS.OPP_SUMMARY_MIN} and ${FIELD_LIMITS.OPP_SUMMARY_MAX} characters.`;
  }
  if (!isValidHttpsUrl(officialLink)) {
    return 'Official link must start with https:// and be between 10 and 500 characters.';
  }
  if (videoUrl !== '') {
    if (videoUrl.length > FIELD_LIMITS.OPP_VIDEO_MAX || !PATTERNS.YOUTUBE_URL.test(videoUrl)) {
      return 'Optional video URL must be a valid https://youtube.com or https://youtu.be link.';
    }
  }
  if (srcName.length > FIELD_LIMITS.SOURCE_NAME_MAX) {
    return `Source name must be ${FIELD_LIMITS.SOURCE_NAME_MAX} characters or fewer.`;
  }
  if (srcUrl !== '' && !isValidHttpsUrl(srcUrl)) {
    return 'Source URL must start with https:// if provided.';
  }
  if (srcDate !== '' && !isValidIsoCalendarDate(srcDate)) {
    return 'Date checked must be a valid calendar date (YYYY-MM-DD).';
  }
  if (mode === 'publish' && !hasVerifiedSourceFields(input.source)) {
    return 'Publishing requires both Source name (at least 2 characters) and Date checked.';
  }

  return null;
}

export async function createSingleOpportunityAsStaff(params: {
  input: SingleOpportunityInput;
  mode: 'draft' | 'publish';
  staffUid: string;
  staffName: string;
  isAdmin: boolean;
  newOrganization?: NewOrgInlineInput | null;
}): Promise<{ opportunityId: string; createdOrganizationId: string | null }> {
  const { input, mode, staffUid, staffName, isAdmin, newOrganization } = params;

  const validationError = validateSingleOpportunityInput(input, mode);
  if (validationError) {
    throw new Error(validationError);
  }

  let resolvedOrgId = input.organizationId || null;
  let resolvedOrgName = input.organizationName.trim();
  let createdOrganizationId: string | null = null;

  if (newOrganization) {
    if (!isAdmin) {
      throw new Error('Only administrators can create new organization directory records.');
    }
    const cleanOrgName = newOrganization.name.trim();
    const cleanWebsite = newOrganization.website.trim();
    const cleanOrgCountry = newOrganization.country.trim();
    const cleanEmail = newOrganization.contactEmail.trim();

    if (
      cleanOrgName.length < FIELD_LIMITS.ORG_NAME_MIN ||
      cleanOrgName.length > FIELD_LIMITS.ORG_NAME_MAX
    ) {
      throw new Error(
        `New organization name must be between ${FIELD_LIMITS.ORG_NAME_MIN} and ${FIELD_LIMITS.ORG_NAME_MAX} characters.`
      );
    }
    if (!isValidHttpsUrl(cleanWebsite) || cleanWebsite.length > FIELD_LIMITS.ORG_WEBSITE_MAX) {
      throw new Error('New organization website must start with https://.');
    }
    if (cleanOrgCountry.length > FIELD_LIMITS.ORG_COUNTRY_MAX) {
      throw new Error(
        `Organization country must be ${FIELD_LIMITS.ORG_COUNTRY_MAX} characters or fewer.`
      );
    }
    if (cleanEmail && (!PATTERNS.EMAIL.test(cleanEmail) || cleanEmail.length > FIELD_LIMITS.ORG_CONTACT_EMAIL_MAX)) {
      throw new Error('Please enter a valid organization contact email address.');
    }

    const orgRef = doc(collection(db, 'organizations'));
    const orgBatch = writeBatch(db);
    orgBatch.set(orgRef, {
      name: cleanOrgName,
      website: cleanWebsite,
      country: cleanOrgCountry,
      verified: Boolean(newOrganization.verified),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (cleanEmail) {
      orgBatch.set(doc(db, 'organizations', orgRef.id, 'private', 'contact'), {
        contactEmail: cleanEmail,
        updatedAt: serverTimestamp(),
      });
    }

    const orgLogRef = doc(collection(db, 'auditLog'));
    orgBatch.set(orgLogRef, {
      actorId: staffUid,
      actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
      action: 'create_org',
      targetId: orgRef.id,
      targetTitle: cleanOrgName.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
      reason: newOrganization.verified
        ? `Created and verified organization "${cleanOrgName}" during single entry`
        : `Created organization "${cleanOrgName}" during single entry`,
      createdAt: serverTimestamp(),
    });

    try {
      await orgBatch.commit();
      resolvedOrgId = orgRef.id;
      resolvedOrgName = cleanOrgName;
      createdOrganizationId = orgRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `organizations/${orgRef.id}`);
    }
  }

  const oppRef = doc(collection(db, 'opportunities'));
  const deadlineObj = new Date(`${input.deadlineDate}T23:59:59`);
  const cleanTitle = input.title.trim();
  const cleanSource: OpportunitySource = {
    name: input.source.name.trim(),
    url: input.source.url.trim(),
    dateChecked: input.source.dateChecked.trim(),
  };

  const batch = writeBatch(db);

  const resolvedRemoteMode = resolveRemoteMode(input);

  batch.set(oppRef, {
    title: cleanTitle,
    type: input.type,
    location: input.location.trim(),
    country: input.country.trim(),
    isRemote: remoteModeToIsRemote(resolvedRemoteMode),
    remoteMode: resolvedRemoteMode,
    deadline: Timestamp.fromDate(deadlineObj),
    eligibility: input.eligibility.trim(),
    summary: input.summary.trim(),
    officialLink: input.officialLink.trim(),
    videoUrl: input.videoUrl.trim(),
    organizationName: resolvedOrgName,
    organizationId: resolvedOrgId,
    source: cleanSource,
    importedFrom: 'manual',
    status: mode === 'publish' ? 'published' : 'pending',
    rejectionReason: null,
    submittedBy: staffUid,
    reviewedBy: mode === 'publish' ? staffUid : null,
    publishedAt: mode === 'publish' ? serverTimestamp() : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: staffUid,
    actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: mode === 'publish' ? 'approve' : 'create',
    targetId: oppRef.id,
    targetTitle: cleanTitle.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason:
      mode === 'publish'
        ? `Published directly from single entry (source: ${cleanSource.name})`
        : 'Saved as draft (pending) from single entry',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      opportunityId: oppRef.id,
      createdOrganizationId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `opportunities/${oppRef.id}`);
  }
}

export async function fetchReviewQueueOpportunities(): Promise<Opportunity[]> {
  const all = await fetchAllOpportunitiesForStaff();
  return all
    .filter((item) => item.status === 'pending' || item.status === 'needs_changes')
    .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
}

export async function approveOpportunityWithSource(params: {
  opportunity: Opportunity;
  source: OpportunitySource;
  staffUid: string;
  staffName: string;
  note?: string;
}): Promise<void> {
  const { opportunity, source, staffUid, staffName, note } = params;
  const cleanSource: OpportunitySource = {
    name: source.name.trim(),
    url: source.url.trim(),
    dateChecked: source.dateChecked.trim(),
  };

  if (!hasVerifiedSourceFields(cleanSource)) {
    throw new Error(
      'Source name (at least 2 characters) and a valid Date checked (YYYY-MM-DD) are required before approving.'
    );
  }

  const oppPath = `opportunities/${opportunity.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunity.id), {
    status: 'published',
    source: cleanSource,
    rejectionReason: null,
    reviewedBy: staffUid,
    publishedAt: opportunity.publishedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const cleanReason =
    (note ?? '').trim().slice(0, FIELD_LIMITS.REASON_MAX) ||
    `Approved for publication (source: ${cleanSource.name}, checked ${cleanSource.dateChecked})`;

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: staffUid,
    actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: 'approve',
    targetId: opportunity.id,
    targetTitle: opportunity.title.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export async function reviewDecisionWithReason(params: {
  opportunity: Opportunity;
  decision: 'needs_changes' | 'rejected';
  reason: string;
  source?: OpportunitySource;
  staffUid: string;
  staffName: string;
}): Promise<void> {
  const { opportunity, decision, reason, source, staffUid, staffName } = params;
  const cleanReason = reason.trim().slice(0, FIELD_LIMITS.REASON_MAX);
  if (cleanReason.length < FIELD_LIMITS.REASON_MIN) {
    throw new Error(
      `A reason of at least ${FIELD_LIMITS.REASON_MIN} characters is required.`
    );
  }

  const oppPath = `opportunities/${opportunity.id}`;
  const batch = writeBatch(db);

  const updatePayload: Record<string, unknown> = {
    status: decision,
    rejectionReason: cleanReason,
    reviewedBy: staffUid,
    updatedAt: serverTimestamp(),
  };

  if (source) {
    const cleanSource: OpportunitySource = {
      name: source.name.trim(),
      url: source.url.trim(),
      dateChecked: source.dateChecked.trim(),
    };
    if (cleanSource.url !== '' && !isValidHttpsUrl(cleanSource.url)) {
      throw new Error('Source URL must start with https:// if provided.');
    }
    if (cleanSource.dateChecked !== '' && !isValidIsoCalendarDate(cleanSource.dateChecked)) {
      throw new Error('Date checked must be a valid YYYY-MM-DD date.');
    }
    updatePayload.source = cleanSource;
  }

  batch.update(doc(db, 'opportunities', opportunity.id), updatePayload);

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: staffUid,
    actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: decision === 'needs_changes' ? 'request_changes' : 'reject',
    targetId: opportunity.id,
    targetTitle: opportunity.title.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export interface StaffOpportunityEditInput {
  title: string;
  organizationId: string | null;
  organizationName: string;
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
  source: OpportunitySource;
}

export async function editOpportunityAsStaff(params: {
  opportunity: Opportunity;
  edits: StaffOpportunityEditInput;
  staffUid: string;
  staffName: string;
  editNote?: string;
}): Promise<void> {
  const { opportunity, edits, staffUid, staffName, editNote } = params;

  const validationError = validateSingleOpportunityInput(
    edits,
    opportunity.status === 'published' ? 'publish' : 'draft'
  );
  if (validationError) {
    throw new Error(validationError);
  }

  const oppPath = `opportunities/${opportunity.id}`;
  const deadlineObj = new Date(`${edits.deadlineDate}T23:59:59`);
  const cleanTitle = edits.title.trim();
  const resolvedRemoteMode = resolveRemoteMode(edits);
  const cleanSource: OpportunitySource = {
    name: edits.source.name.trim(),
    url: edits.source.url.trim(),
    dateChecked: edits.source.dateChecked.trim(),
  };

  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunity.id), {
    title: cleanTitle,
    type: edits.type,
    location: edits.location.trim(),
    country: edits.country.trim(),
    isRemote: remoteModeToIsRemote(resolvedRemoteMode),
    remoteMode: resolvedRemoteMode,
    deadline: Timestamp.fromDate(deadlineObj),
    eligibility: edits.eligibility.trim(),
    summary: edits.summary.trim(),
    officialLink: edits.officialLink.trim(),
    videoUrl: edits.videoUrl.trim(),
    organizationName: edits.organizationName.trim(),
    organizationId: edits.organizationId || null,
    source: cleanSource,
    reviewedBy: staffUid,
    updatedAt: serverTimestamp(),
  });

  // Always log edits to published listings (and record edit note in auditLog)
  if (opportunity.status === 'published' || (editNote && editNote.trim().length > 0)) {
    const cleanReason =
      (editNote ?? '').trim().slice(0, FIELD_LIMITS.REASON_MAX) ||
      `Edited published listing "${cleanTitle}"`;
    const logRef = doc(collection(db, 'auditLog'));
    batch.set(logRef, {
      actorId: staffUid,
      actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
      action: 'edit',
      targetId: opportunity.id,
      targetTitle: cleanTitle.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
      reason: cleanReason,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export async function removeOpportunityAsStaff(params: {
  opportunity: Opportunity;
  reason: string;
  staffUid: string;
  staffName: string;
}): Promise<void> {
  const { opportunity, reason, staffUid, staffName } = params;
  const cleanReason = reason.trim().slice(0, FIELD_LIMITS.REASON_MAX);
  if (cleanReason.length < FIELD_LIMITS.REASON_MIN) {
    throw new Error(
      `A removal reason of at least ${FIELD_LIMITS.REASON_MIN} characters is required.`
    );
  }

  const oppPath = `opportunities/${opportunity.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunity.id), {
    status: 'removed',
    rejectionReason: cleanReason,
    reviewedBy: staffUid,
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: staffUid,
    actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: 'remove',
    targetId: opportunity.id,
    targetTitle: opportunity.title.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}

export async function markOpportunityExpiredAsStaff(params: {
  opportunity: Opportunity;
  staffUid: string;
  staffName: string;
  reason?: string;
}): Promise<void> {
  const { opportunity, staffUid, staffName, reason } = params;
  const oppPath = `opportunities/${opportunity.id}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'opportunities', opportunity.id), {
    status: 'expired',
    reviewedBy: staffUid,
    updatedAt: serverTimestamp(),
  });

  const cleanReason =
    (reason ?? '').trim().slice(0, FIELD_LIMITS.REASON_MAX) ||
    'Marked as expired manually by staff';

  const logRef = doc(collection(db, 'auditLog'));
  batch.set(logRef, {
    actorId: staffUid,
    actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
    action: 'expire',
    targetId: opportunity.id,
    targetTitle: opportunity.title.slice(0, FIELD_LIMITS.AUDIT_TARGET_TITLE_MAX),
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, oppPath);
  }
}


