/**
 * Seed script for Opportunity Hub.
 *
 * Adds 5 verified organizations and 10 presentation-ready opportunities
 * (8 published across Education, Work, and Internships + 2 pending items
 * for the Review Queue) conforming to firestore.rules.
 *
 * Usage:
 *   SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_PASSWORD="your-password" npm run seed
 */

import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  buildPresentationOpportunities,
  computeDeadlineDate,
  PRESENTATION_ORGANIZATIONS,
} from '../src/lib/sampleData';

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
if (!fs.existsSync(configPath)) {
  console.error('Missing firebase-applet-config.json in project root.');
  process.exit(1);
}

const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const adminEmail = process.env.SEED_ADMIN_EMAIL;
const adminPassword = process.env.SEED_ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  console.error(
    'Please provide SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD environment variables for a verified admin account.'
  );
  process.exit(1);
}

async function runSeed() {
  const cred = await signInWithEmailAndPassword(auth, adminEmail!, adminPassword!);
  const uid = cred.user.uid;
  console.log(`Signed in as admin UID: ${uid}`);

  let createdOrgs = 0;
  for (const org of PRESENTATION_ORGANIZATIONS) {
    const orgRef = doc(db, 'organizations', org.id);
    const existingOrg = await getDoc(orgRef);
    if (!existingOrg.exists()) {
      await setDoc(orgRef, {
        name: org.name,
        website: org.website,
        country: org.country,
        verified: org.verified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'organizations', org.id, 'private', 'contact'), {
        contactEmail: org.contactEmail,
        updatedAt: serverTimestamp(),
      });
      createdOrgs += 1;
    }
  }
  console.log(`Created ${createdOrgs} organization(s) (${PRESENTATION_ORGANIZATIONS.length - createdOrgs} already existed).`);

  const sampleOpportunities = buildPresentationOpportunities();
  let createdOpps = 0;
  for (const opp of sampleOpportunities) {
    const oppRef = doc(db, 'opportunities', opp.id);
    const existingOpp = await getDoc(oppRef);
    if (!existingOpp.exists()) {
      const isPublished = opp.status === 'published';
      await setDoc(oppRef, {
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
        submittedBy: uid,
        reviewedBy: isPublished ? uid : null,
        publishedAt: isPublished ? serverTimestamp() : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdOpps += 1;
    }
  }
  console.log(`Created ${createdOpps} opportunity record(s) (${sampleOpportunities.length - createdOpps} already existed).`);
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
