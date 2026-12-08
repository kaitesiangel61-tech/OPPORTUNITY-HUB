/**
 * Seed script for Opportunity Hub.
 *
 * Adds 8 clearly marked SAMPLE opportunities mixing Kampala and global listings
 * across education, work, and internships using ONLY the 5 approved official
 * homepages:
 *   - https://www.chevening.org
 *   - https://www.unv.org
 *   - https://www.psc.go.ug
 *   - https://www.mak.ac.ug
 *   - https://reliefweb.int/jobs
 *
 * Usage:
 *   SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_PASSWORD="your-password" npm run seed
 */

import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getFirestore, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';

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

const SAMPLE_ORGS = [
  { id: 'sample-org-mak', name: 'Makerere University (SAMPLE)', website: 'https://www.mak.ac.ug', verified: true },
  { id: 'sample-org-psc', name: 'Public Service Commission Uganda (SAMPLE)', website: 'https://www.psc.go.ug', verified: true },
  { id: 'sample-org-chevening', name: 'Chevening (SAMPLE)', website: 'https://www.chevening.org', verified: true },
  { id: 'sample-org-unv', name: 'UN Volunteers (SAMPLE)', website: 'https://www.unv.org', verified: true },
  { id: 'sample-org-reliefweb', name: 'ReliefWeb (SAMPLE)', website: 'https://reliefweb.int/jobs', verified: true },
];

const SAMPLE_OPPORTUNITIES = [
  {
    id: 'sample-opp-1',
    title: 'SAMPLE: Makerere University Undergraduate Admissions',
    type: 'education',
    location: 'Kampala',
    country: 'Uganda',
    isRemote: false,
    deadline: new Date('2027-03-31T23:59:59Z'),
    eligibility: 'Applicants meeting Uganda National Examinations Board A-Level or equivalent entry requirements.',
    summary: 'SAMPLE listing illustrating undergraduate admission information via the official Makerere University portal.',
    officialLink: 'https://www.mak.ac.ug',
    videoUrl: '',
    organizationName: 'Makerere University (SAMPLE)',
    organizationId: 'sample-org-mak',
  },
  {
    id: 'sample-opp-2',
    title: 'SAMPLE: Chevening Postgraduate Scholarships',
    type: 'education',
    location: 'Global',
    country: 'United Kingdom',
    isRemote: false,
    deadline: new Date('2027-11-04T23:59:59Z'),
    eligibility: 'Citizens of Chevening-eligible countries holding an undergraduate degree and two years of work experience.',
    summary: 'SAMPLE listing illustrating fully funded one-year master’s study opportunities through the official Chevening site.',
    officialLink: 'https://www.chevening.org',
    videoUrl: '',
    organizationName: 'Chevening (SAMPLE)',
    organizationId: 'sample-org-chevening',
  },
  {
    id: 'sample-opp-3',
    title: 'SAMPLE: Makerere Research Assistantship & Postgraduate Study',
    type: 'education',
    location: 'Kampala',
    country: 'Uganda',
    isRemote: false,
    deadline: new Date('2027-05-15T23:59:59Z'),
    eligibility: 'Graduates with relevant academic transcripts seeking postgraduate research pathways.',
    summary: 'SAMPLE listing highlighting academic fellowship announcements hosted on the Makerere University homepage.',
    officialLink: 'https://www.mak.ac.ug',
    videoUrl: '',
    organizationName: 'Makerere University (SAMPLE)',
    organizationId: 'sample-org-mak',
  },
  {
    id: 'sample-opp-4',
    title: 'SAMPLE: Public Service Commission Uganda Graduate Recruitment',
    type: 'work',
    location: 'Kampala',
    country: 'Uganda',
    isRemote: false,
    deadline: new Date('2027-04-20T23:59:59Z'),
    eligibility: 'Ugandan citizens meeting advertised public service qualification standards.',
    summary: 'SAMPLE listing demonstrating government civil service job announcements posted on the official PSC portal.',
    officialLink: 'https://www.psc.go.ug',
    videoUrl: '',
    organizationName: 'Public Service Commission Uganda (SAMPLE)',
    organizationId: 'sample-org-psc',
  },
  {
    id: 'sample-opp-5',
    title: 'SAMPLE: ReliefWeb Humanitarian Programme Officer Roles',
    type: 'work',
    location: 'Global',
    country: 'Global',
    isRemote: true,
    deadline: new Date('2027-06-10T23:59:59Z'),
    eligibility: 'Humanitarian and development practitioners matching role-specific field or remote requirements.',
    summary: 'SAMPLE listing pointing to verified NGO and humanitarian job openings listed on ReliefWeb.',
    officialLink: 'https://reliefweb.int/jobs',
    videoUrl: '',
    organizationName: 'ReliefWeb (SAMPLE)',
    organizationId: 'sample-org-reliefweb',
  },
  {
    id: 'sample-opp-6',
    title: 'SAMPLE: UN Volunteers Community & Field Assignments',
    type: 'work',
    location: 'Kampala',
    country: 'Uganda',
    isRemote: false,
    deadline: new Date('2027-07-01T23:59:59Z'),
    eligibility: 'Professionals aged 25+ with university credentials or technical experience aligned with UN assignments.',
    summary: 'SAMPLE listing showcasing national and international UN Volunteer work placements via the official UNV homepage.',
    officialLink: 'https://www.unv.org',
    videoUrl: '',
    organizationName: 'UN Volunteers (SAMPLE)',
    organizationId: 'sample-org-unv',
  },
  {
    id: 'sample-opp-7',
    title: 'SAMPLE: UN Online Volunteering & Youth Internship Pathways',
    type: 'internships',
    location: 'Global',
    country: 'Global',
    isRemote: true,
    deadline: new Date('2027-08-15T23:59:59Z'),
    eligibility: 'Students and early-career contributors able to commit remotely to UN agency projects.',
    summary: 'SAMPLE listing for remote youth and online volunteering internships hosted through UN Volunteers.',
    officialLink: 'https://www.unv.org',
    videoUrl: '',
    organizationName: 'UN Volunteers (SAMPLE)',
    organizationId: 'sample-org-unv',
  },
  {
    id: 'sample-opp-8',
    title: 'SAMPLE: Humanitarian Field & Operations Internships',
    type: 'internships',
    location: 'Kampala',
    country: 'Uganda',
    isRemote: false,
    deadline: new Date('2027-09-01T23:59:59Z'),
    eligibility: 'University students or recent graduates interested in NGO coordination and communications.',
    summary: 'SAMPLE listing pointing to official NGO internship postings aggregated on ReliefWeb Jobs.',
    officialLink: 'https://reliefweb.int/jobs',
    videoUrl: '',
    organizationName: 'ReliefWeb (SAMPLE)',
    organizationId: 'sample-org-reliefweb',
  },
];

async function runSeed() {
  const cred = await signInWithEmailAndPassword(auth, adminEmail!, adminPassword!);
  const uid = cred.user.uid;
  console.log(`Signed in as admin UID: ${uid}`);

  for (const org of SAMPLE_ORGS) {
    await setDoc(doc(db, 'organizations', org.id), {
      name: org.name,
      website: org.website,
      verified: org.verified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  console.log(`Seeded ${SAMPLE_ORGS.length} sample organizations.`);

  for (const opp of SAMPLE_OPPORTUNITIES) {
    await setDoc(doc(db, 'opportunities', opp.id), {
      title: opp.title,
      type: opp.type,
      location: opp.location,
      country: opp.country,
      isRemote: opp.isRemote,
      deadline: Timestamp.fromDate(opp.deadline),
      eligibility: opp.eligibility,
      summary: opp.summary,
      officialLink: opp.officialLink,
      videoUrl: opp.videoUrl,
      organizationName: opp.organizationName,
      organizationId: opp.organizationId,
      status: 'published',
      rejectionReason: null,
      submittedBy: uid,
      reviewedBy: uid,
      publishedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  console.log(`Seeded ${SAMPLE_OPPORTUNITIES.length} SAMPLE opportunities.`);
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
