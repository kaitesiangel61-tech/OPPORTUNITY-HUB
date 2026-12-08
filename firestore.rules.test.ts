import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'opportunity-hub-rules-test';
let testEnv: RulesTestEnvironment;

function buildPendingOpportunity(submittedBy: string, overrides: Record<string, unknown> = {}) {
  return {
    title: 'SAMPLE Graduate Scholarship',
    type: 'education',
    location: 'Kampala',
    country: 'Uganda',
    isRemote: false,
    deadline: Timestamp.fromDate(new Date('2027-06-30T23:59:59Z')),
    eligibility: 'Open to final-year undergraduate students meeting academic criteria.',
    summary: 'A sample scholarship listing linking to an official university portal.',
    officialLink: 'https://www.mak.ac.ug',
    videoUrl: '',
    organizationName: 'Makerere University',
    organizationId: null,
    source: {
      name: '',
      url: '',
      dateChecked: '',
    },
    importedFrom: 'submission',
    status: 'pending',
    rejectionReason: null,
    submittedBy,
    reviewedBy: null,
    publishedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

beforeAll(async () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();

    await setDoc(doc(db, 'users', 'contrib-1'), {
      displayName: 'Verified Contributor',
      email: 'contrib1@example.com',
      role: 'contributor',
      createdAt: now,
    });

    await setDoc(doc(db, 'users', 'contrib-2'), {
      displayName: 'Second Contributor',
      email: 'contrib2@example.com',
      role: 'contributor',
      createdAt: now,
    });

    await setDoc(doc(db, 'users', 'mod-1'), {
      displayName: 'Platform Moderator',
      email: 'mod1@example.com',
      role: 'moderator',
      createdAt: now,
    });

    await setDoc(doc(db, 'users', 'admin-1'), {
      displayName: 'Platform Admin',
      email: 'admin1@example.com',
      role: 'admin',
      createdAt: now,
    });

    await setDoc(doc(db, 'organizations', 'org-mak'), {
      name: 'Makerere University',
      website: 'https://www.mak.ac.ug',
      country: 'Uganda',
      verified: false,
      createdAt: now,
    });

    await setDoc(doc(db, 'organizations', 'org-mak', 'private', 'contact'), {
      contactEmail: 'admissions@example.org',
      updatedAt: now,
    });

    await setDoc(doc(db, 'opportunities', 'opp-published'), {
      ...buildPendingOpportunity('contrib-1'),
      source: {
        name: 'Makerere Admissions',
        url: 'https://www.mak.ac.ug',
        dateChecked: '2026-12-01',
      },
      status: 'published',
      reviewedBy: 'mod-1',
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'opportunities', 'opp-pending'), {
      ...buildPendingOpportunity('contrib-1'),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'auditLog', 'log-1'), {
      actorId: 'mod-1',
      actorName: 'Platform Moderator',
      action: 'approve',
      targetId: 'opp-published',
      reason: 'Initial approval',
      createdAt: now,
    });
  });
});

describe('Opportunity Hub & Admin Firestore Security Rules', () => {
  it('allows visitors to read published opportunities, but denies reading pending items', async () => {
    const visitorDb = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(visitorDb, 'opportunities', 'opp-published')));
    await assertFails(getDoc(doc(visitorDb, 'opportunities', 'opp-pending')));
    await assertFails(
      getDocs(query(collection(visitorDb, 'opportunities'), where('status', '==', 'pending')))
    );
  });

  it('allows moderators and admins to read the full opportunities collection including pending items', async () => {
    const mod1Db = testEnv
      .authenticatedContext('mod-1', { email: 'mod1@example.com', email_verified: true })
      .firestore();

    await assertSucceeds(getDoc(doc(mod1Db, 'opportunities', 'opp-pending')));
    await assertSucceeds(getDocs(collection(mod1Db, 'opportunities')));
  });

  it('denies another contributor from reading someone else pending submission, while allowing owner', async () => {
    const contrib2Db = testEnv
      .authenticatedContext('contrib-2', { email: 'contrib2@example.com', email_verified: true })
      .firestore();
    const contrib1Db = testEnv
      .authenticatedContext('contrib-1', { email: 'contrib1@example.com', email_verified: true })
      .firestore();

    await assertFails(getDoc(doc(contrib2Db, 'opportunities', 'opp-pending')));
    await assertSucceeds(getDoc(doc(contrib1Db, 'opportunities', 'opp-pending')));
  });

  it('allows a verified contributor to submit a valid pending opportunity', async () => {
    const contrib1Db = testEnv
      .authenticatedContext('contrib-1', { email: 'contrib1@example.com', email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(contrib1Db, 'opportunities', 'opp-new'), buildPendingOpportunity('contrib-1'))
    );

    await assertSucceeds(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-both'),
        buildPendingOpportunity('contrib-1', {
          isRemote: true,
          remoteMode: 'both',
        })
      )
    );

    await assertFails(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-bad-mode'),
        buildPendingOpportunity('contrib-1', {
          isRemote: false,
          remoteMode: 'both',
        })
      )
    );
  });

  it('denies unverified users, contributor publish attempts, http links, >400 char summaries, and ID spoofing', async () => {
    const unverifiedDb = testEnv
      .authenticatedContext('unverified-1', { email: 'u@example.com', email_verified: false })
      .firestore();
    const contrib1Db = testEnv
      .authenticatedContext('contrib-1', { email: 'contrib1@example.com', email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(unverifiedDb, 'opportunities', 'opp-unv'), buildPendingOpportunity('unverified-1'))
    );

    await assertFails(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-autopub'),
        buildPendingOpportunity('contrib-1', {
          status: 'published',
          reviewedBy: 'contrib-1',
          publishedAt: serverTimestamp(),
          source: { name: 'Official Site', url: 'https://www.mak.ac.ug', dateChecked: '2026-12-03' },
        })
      )
    );

    await assertFails(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-spoof'),
        buildPendingOpportunity('contrib-2')
      )
    );

    await assertFails(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-http'),
        buildPendingOpportunity('contrib-1', { officialLink: 'http://www.mak.ac.ug' })
      )
    );

    await assertFails(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-longsum'),
        buildPendingOpportunity('contrib-1', { summary: 'A'.repeat(401) })
      )
    );

    await assertFails(
      setDoc(
        doc(contrib1Db, 'opportunities', 'opp-shadow'),
        buildPendingOpportunity('contrib-1', { isVerified: true })
      )
    );
  });

  it('denies a contributor from publishing, and requires verified source fields when moderator approves or publishes directly', async () => {
    const contrib1Db = testEnv
      .authenticatedContext('contrib-1', { email: 'contrib1@example.com', email_verified: true })
      .firestore();
    const mod1Db = testEnv
      .authenticatedContext('mod-1', { email: 'mod1@example.com', email_verified: true })
      .firestore();

    // Contributor cannot publish an existing pending opportunity
    await assertFails(
      updateDoc(doc(contrib1Db, 'opportunities', 'opp-pending'), {
        status: 'published',
        source: { name: 'Official Site', url: 'https://www.mak.ac.ug', dateChecked: '2026-12-03' },
        reviewedBy: 'contrib-1',
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Moderator cannot approve without source.name and source.dateChecked
    await assertFails(
      updateDoc(doc(mod1Db, 'opportunities', 'opp-pending'), {
        status: 'published',
        rejectionReason: null,
        reviewedBy: 'mod-1',
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Moderator can approve when source.name and source.dateChecked are filled in
    await assertSucceeds(
      updateDoc(doc(mod1Db, 'opportunities', 'opp-pending'), {
        status: 'published',
        source: {
          name: 'Makerere Admissions Office',
          url: 'https://www.mak.ac.ug',
          dateChecked: '2026-12-03',
        },
        rejectionReason: null,
        reviewedBy: 'mod-1',
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Moderator can create manual entry directly as published when source is verified
    await assertSucceeds(
      setDoc(
        doc(mod1Db, 'opportunities', 'opp-manual-pub'),
        buildPendingOpportunity('mod-1', {
          importedFrom: 'manual',
          status: 'published',
          reviewedBy: 'mod-1',
          publishedAt: serverTimestamp(),
          source: {
            name: 'Official Announcement',
            url: 'https://www.mak.ac.ug',
            dateChecked: '2026-12-03',
          },
        })
      )
    );

    // Moderator cannot create CSV entry directly as published
    await assertFails(
      setDoc(
        doc(mod1Db, 'opportunities', 'opp-csv-pub'),
        buildPendingOpportunity('mod-1', {
          importedFrom: 'csv',
          status: 'published',
          reviewedBy: 'mod-1',
          publishedAt: serverTimestamp(),
          source: {
            name: 'CSV Sheet',
            url: 'https://www.mak.ac.ug',
            dateChecked: '2026-12-03',
          },
        })
      )
    );

    // Moderator can mark published listing expired, and remove only with a reason
    await assertFails(
      updateDoc(doc(mod1Db, 'opportunities', 'opp-published'), {
        status: 'removed',
        rejectionReason: '',
        reviewedBy: 'mod-1',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(mod1Db, 'opportunities', 'opp-published'), {
        status: 'expired',
        reviewedBy: 'mod-1',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies moderators from changing roles, denies admins from changing their own role, and allows admin changes to other users', async () => {
    const contrib1Db = testEnv
      .authenticatedContext('contrib-1', { email: 'contrib1@example.com', email_verified: true })
      .firestore();
    const mod1Db = testEnv
      .authenticatedContext('mod-1', { email: 'mod1@example.com', email_verified: true })
      .firestore();
    const newUserDb = testEnv
      .authenticatedContext('new-user', { email: 'new@example.com', email_verified: true })
      .firestore();
    const admin1Db = testEnv
      .authenticatedContext('admin-1', { email: 'admin1@example.com', email_verified: true })
      .firestore();

    // Contributor cannot elevate own role
    await assertFails(
      updateDoc(doc(contrib1Db, 'users', 'contrib-1'), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      })
    );

    // Moderator cannot change roles
    await assertFails(
      updateDoc(doc(mod1Db, 'users', 'contrib-1'), {
        role: 'moderator',
        updatedAt: serverTimestamp(),
      })
    );

    // Admin cannot change their own role
    await assertFails(
      updateDoc(doc(admin1Db, 'users', 'admin-1'), {
        role: 'moderator',
        updatedAt: serverTimestamp(),
      })
    );

    // New user cannot self-assign admin on create
    await assertFails(
      setDoc(doc(newUserDb, 'users', 'new-user'), {
        displayName: 'New User',
        email: 'new@example.com',
        role: 'admin',
        createdAt: serverTimestamp(),
      })
    );

    // Admin can update another user's role
    await assertSucceeds(
      updateDoc(doc(admin1Db, 'users', 'contrib-1'), {
        role: 'moderator',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('enforces email verification even for bootstrapped admin email spoofing', async () => {
    const spoofedAdminDb = testEnv
      .authenticatedContext('spoof-id', {
        email: 'kaitesiangel61@gmail.com',
        email_verified: false,
      })
      .firestore();

    await assertFails(
      updateDoc(doc(spoofedAdminDb, 'organizations', 'org-mak'), {
        verified: true,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('protects organization private contactEmail and enforces immutable auditLog entries including bulk_import', async () => {
    const mod1Db = testEnv
      .authenticatedContext('mod-1', { email: 'mod1@example.com', email_verified: true })
      .firestore();
    const admin1Db = testEnv
      .authenticatedContext('admin-1', { email: 'admin1@example.com', email_verified: true })
      .firestore();
    const contrib1Db = testEnv
      .authenticatedContext('contrib-1', { email: 'contrib1@example.com', email_verified: true })
      .firestore();

    // Public/contributor cannot read organization private contact email
    await assertFails(
      getDoc(doc(contrib1Db, 'organizations', 'org-mak', 'private', 'contact'))
    );

    // Moderator can read organization private contact email, but cannot write organization or contact email
    await assertSucceeds(
      getDoc(doc(mod1Db, 'organizations', 'org-mak', 'private', 'contact'))
    );
    await assertFails(
      updateDoc(doc(mod1Db, 'organizations', 'org-mak'), {
        verified: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(mod1Db, 'organizations', 'org-mak', 'private', 'contact'), {
        contactEmail: 'mod@example.com',
        updatedAt: serverTimestamp(),
      })
    );

    // Admin can verify organization and update contact email
    await assertSucceeds(
      updateDoc(doc(admin1Db, 'organizations', 'org-mak'), {
        verified: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(admin1Db, 'organizations', 'org-mak', 'private', 'contact'), {
        contactEmail: 'grants@example.org',
        updatedAt: serverTimestamp(),
      })
    );

    // Contributor cannot create audit log
    await assertFails(
      setDoc(doc(contrib1Db, 'auditLog', 'log-bad'), {
        actorId: 'contrib-1',
        action: 'approve',
        targetId: 'opp-pending',
        reason: 'Self approve',
        createdAt: serverTimestamp(),
      })
    );

    // Moderator can create bulk_import audit log
    await assertSucceeds(
      setDoc(doc(mod1Db, 'auditLog', 'log-import'), {
        actorId: 'mod-1',
        actorName: 'Platform Moderator',
        action: 'bulk_import',
        targetId: 'batch-1',
        reason: 'Imported 5 rows from sample_import.csv',
        fileName: 'sample_import.csv',
        rowCount: 5,
        createdAt: serverTimestamp(),
      })
    );

    // Nobody (even admin) can update or delete audit log entries
    await assertFails(
      updateDoc(doc(admin1Db, 'auditLog', 'log-1'), {
        reason: 'Tampered reason',
      })
    );
    await assertFails(deleteDoc(doc(admin1Db, 'auditLog', 'log-1')));
  });
});
