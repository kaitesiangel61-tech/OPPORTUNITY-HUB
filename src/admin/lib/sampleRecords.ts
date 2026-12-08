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
  buildPresentationOpportunities,
  computeDeadlineDate,
  PRESENTATION_ORGANIZATIONS,
} from '../../lib/sampleData';
import { FIELD_LIMITS } from '../../lib/validation';

export interface SampleSeedResult {
  createdOrgs: number;
  createdOpps: number;
  skippedOrgs: number;
  skippedOpps: number;
}

/**
 * Explicitly seeds presentation-ready organizations and opportunities when
 * invoked by an administrator. Existing sample document IDs are skipped so
 * re-running is safe and idempotent.
 */
export async function seedPresentationSampleRecords(params: {
  adminUid: string;
  adminName: string;
}): Promise<SampleSeedResult> {
  const { adminUid, adminName } = params;

  let existingOrgIds = new Set<string>();
  let existingOppIds = new Set<string>();

  try {
    const [orgSnap, oppSnap] = await Promise.all([
      getDocs(collection(db, 'organizations')),
      getDocs(collection(db, 'opportunities')),
    ]);
    existingOrgIds = new Set(orgSnap.docs.map((d) => d.id));
    existingOppIds = new Set(oppSnap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'organizations');
  }

  const missingOrgs = PRESENTATION_ORGANIZATIONS.filter((org) => !existingOrgIds.has(org.id));
  const sampleOpps = buildPresentationOpportunities();
  const missingOpps = sampleOpps.filter((opp) => !existingOppIds.has(opp.id));

  // Batch 1: Create organizations first so firestore.rules exists() check passes for opportunities.
  if (missingOrgs.length > 0) {
    const orgBatch = writeBatch(db);
    for (const org of missingOrgs) {
      orgBatch.set(doc(db, 'organizations', org.id), {
        name: org.name,
        website: org.website,
        country: org.country,
        verified: org.verified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (org.contactEmail) {
        orgBatch.set(doc(db, 'organizations', org.id, 'private', 'contact'), {
          contactEmail: org.contactEmail,
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await orgBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'organizations');
    }
  }

  // Batch 2: Create missing sample opportunities + single auditLog entry.
  if (missingOpps.length > 0 || missingOrgs.length > 0) {
    const oppBatch = writeBatch(db);

    for (const opp of missingOpps) {
      const isPublished = opp.status === 'published';
      oppBatch.set(doc(db, 'opportunities', opp.id), {
        title: opp.title,
        type: opp.type,
        location: opp.location,
        country: opp.country,
        isRemote: opp.isRemote,
        remoteMode: opp.remoteMode,
        deadline: Timestamp.fromDate(computeDeadlineDate(opp.deadlineOffsetDays)),
        eligibility: opp.eligibility,
        summary: opp.summary,
        officialLink: opp.officialLink,
        videoUrl: opp.videoUrl,
        organizationName: opp.organizationName,
        organizationId: opp.organizationId,
        source: opp.source,
        importedFrom: 'manual',
        status: opp.status,
        rejectionReason: null,
        submittedBy: adminUid,
        reviewedBy: isPublished ? adminUid : null,
        publishedAt: isPublished ? serverTimestamp() : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const logRef = doc(collection(db, 'auditLog'));
    oppBatch.set(logRef, {
      actorId: adminUid,
      actorName: adminName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
      action: 'create',
      targetId: 'presentation-sample-seed',
      targetTitle: 'Presentation sample records',
      reason: `Loaded ${missingOrgs.length} organization(s) and ${missingOpps.length} opportunity record(s) for project presentation`,
      createdAt: serverTimestamp(),
    });

    try {
      await oppBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'opportunities');
    }
  }

  return {
    createdOrgs: missingOrgs.length,
    createdOpps: missingOpps.length,
    skippedOrgs: PRESENTATION_ORGANIZATIONS.length - missingOrgs.length,
    skippedOpps: sampleOpps.length - missingOpps.length,
  };
}
