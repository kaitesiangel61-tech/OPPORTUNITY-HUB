import type {
  OpportunitySource,
  OpportunityType,
  RemoteParticipationMode,
} from '../types/models';

export interface SampleOrganizationRecord {
  id: string;
  name: string;
  website: string;
  country: string;
  verified: boolean;
  contactEmail: string;
}

export interface SampleOpportunityRecord {
  id: string;
  title: string;
  type: OpportunityType;
  location: string;
  country: string;
  remoteMode: RemoteParticipationMode;
  isRemote: boolean;
  deadlineOffsetDays: number;
  eligibility: string;
  summary: string;
  officialLink: string;
  videoUrl: string;
  organizationName: string;
  organizationId: string;
  source: OpportunitySource;
  status: 'published' | 'pending';
}

export function formatIsoDateOffset(offsetDays = 0, baseDate = new Date()): string {
  const dt = new Date(baseDate);
  dt.setHours(12, 0, 0, 0);
  dt.setDate(dt.getDate() + offsetDays);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computeDeadlineDate(offsetDays: number, baseDate = new Date()): Date {
  const iso = formatIsoDateOffset(offsetDays, baseDate);
  return new Date(`${iso}T23:59:59`);
}

export const PRESENTATION_ORGANIZATIONS: SampleOrganizationRecord[] = [
  {
    id: 'pres-org-mak',
    name: 'Makerere University',
    website: 'https://www.mak.ac.ug',
    country: 'Uganda',
    verified: true,
    contactEmail: 'admissions@mak.ac.ug',
  },
  {
    id: 'pres-org-psc',
    name: 'Public Service Commission Uganda',
    website: 'https://www.psc.go.ug',
    country: 'Uganda',
    verified: true,
    contactEmail: 'info@psc.go.ug',
  },
  {
    id: 'pres-org-chevening',
    name: 'Chevening Scholarships',
    website: 'https://www.chevening.org',
    country: 'United Kingdom',
    verified: true,
    contactEmail: 'enquiries@chevening.org',
  },
  {
    id: 'pres-org-unv',
    name: 'United Nations Volunteers',
    website: 'https://www.unv.org',
    country: 'Global',
    verified: true,
    contactEmail: 'support@unv.org',
  },
  {
    id: 'pres-org-reliefweb',
    name: 'ReliefWeb Humanitarian Network',
    website: 'https://reliefweb.int/jobs',
    country: 'Global',
    verified: true,
    contactEmail: 'jobs@reliefweb.int',
  },
];

export function buildPresentationOpportunities(
  baseDate = new Date()
): SampleOpportunityRecord[] {
  const checkedToday = formatIsoDateOffset(0, baseDate);

  return [
    {
      id: 'pres-opp-01',
      title: 'Makerere University Undergraduate & Diploma Admissions',
      type: 'education',
      location: 'Kampala',
      country: 'Uganda',
      remoteMode: 'onsite',
      isRemote: false,
      deadlineOffsetDays: 11,
      eligibility:
        'Applicants holding Uganda Advanced Certificate of Education (UACE) or recognized international equivalent qualifications meeting programme subject requirements.',
      summary:
        'Official academic intake for undergraduate degree and diploma programmes at Makerere University. Review faculty cut-off points, programme guides, and application timelines directly on the university portal.',
      officialLink: 'https://www.mak.ac.ug',
      videoUrl: '',
      organizationName: 'Makerere University',
      organizationId: 'pres-org-mak',
      source: {
        name: 'Makerere University Admissions Portal',
        url: 'https://www.mak.ac.ug',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-02',
      title: 'Chevening Fully Funded Master’s Scholarships',
      type: 'education',
      location: 'London',
      country: 'United Kingdom',
      remoteMode: 'onsite',
      isRemote: false,
      deadlineOffsetDays: 75,
      eligibility:
        'Citizens of Chevening-eligible countries with an accredited undergraduate degree, at least two years of work experience, and a commitment to return home after study.',
      summary:
        'Fully funded one-year UK government scholarships covering tuition, living stipend, and travel for emerging leaders pursuing postgraduate study across accredited UK universities.',
      officialLink: 'https://www.chevening.org',
      videoUrl: '',
      organizationName: 'Chevening Scholarships',
      organizationId: 'pres-org-chevening',
      source: {
        name: 'Chevening Official Portal',
        url: 'https://www.chevening.org',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-03',
      title: 'East African Postgraduate Research Fellowship Track',
      type: 'education',
      location: 'Kampala & Remote',
      country: 'Uganda',
      remoteMode: 'both',
      isRemote: true,
      deadlineOffsetDays: 45,
      eligibility:
        'Master’s graduates and doctoral candidates in science, technology, or public policy affiliated with regional academic institutions.',
      summary:
        'Hybrid research fellowship supporting graduate scholars in public health, agritech, and digital transformation with faculty mentorship and campus lab access.',
      officialLink: 'https://www.mak.ac.ug',
      videoUrl: '',
      organizationName: 'Makerere University',
      organizationId: 'pres-org-mak',
      source: {
        name: 'Makerere Directorate of Research',
        url: 'https://www.mak.ac.ug',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-04',
      title: 'Public Service Commission Graduate Officer Recruitment',
      type: 'work',
      location: 'Kampala',
      country: 'Uganda',
      remoteMode: 'onsite',
      isRemote: false,
      deadlineOffsetDays: 6,
      eligibility:
        'Ugandan nationals holding an honours bachelor’s degree in a relevant discipline with verified academic transcripts and national identification.',
      summary:
        'National civil service recruitment drive for graduate officers across planning, finance, ICT, and community development ministries in Uganda.',
      officialLink: 'https://www.psc.go.ug',
      videoUrl: '',
      organizationName: 'Public Service Commission Uganda',
      organizationId: 'pres-org-psc',
      source: {
        name: 'Public Service Commission Uganda',
        url: 'https://www.psc.go.ug',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-05',
      title: 'UN Volunteers Digital Communications & Data Specialist',
      type: 'work',
      location: 'Global',
      country: 'Global',
      remoteMode: 'remote',
      isRemote: true,
      deadlineOffsetDays: 28,
      eligibility:
        'Professionals aged 25 or older with a university degree and at least two years of experience in communications, analytics, or digital media.',
      summary:
        'Remote UN Volunteer assignment supporting humanitarian agencies with multilingual content strategy, impact reporting, and community data visualization.',
      officialLink: 'https://www.unv.org',
      videoUrl: '',
      organizationName: 'United Nations Volunteers',
      organizationId: 'pres-org-unv',
      source: {
        name: 'UN Volunteers Portal',
        url: 'https://www.unv.org',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-06',
      title: 'Humanitarian Programme Coordinator – East Africa',
      type: 'work',
      location: 'Nairobi',
      country: 'Kenya',
      remoteMode: 'both',
      isRemote: true,
      deadlineOffsetDays: 60,
      eligibility:
        'Practitioners with three or more years of humanitarian or development project management experience and strong grant-reporting skills.',
      summary:
        'Hybrid field and regional coordination role managing emergency preparedness, partner reporting, and local NGO grant workflows across East Africa.',
      officialLink: 'https://reliefweb.int/jobs',
      videoUrl: '',
      organizationName: 'ReliefWeb Humanitarian Network',
      organizationId: 'pres-org-reliefweb',
      source: {
        name: 'ReliefWeb Jobs Board',
        url: 'https://reliefweb.int/jobs',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-07',
      title: 'UN Online Volunteering Youth Policy Internship',
      type: 'internships',
      location: 'Global',
      country: 'Global',
      remoteMode: 'remote',
      isRemote: true,
      deadlineOffsetDays: 38,
      eligibility:
        'Enrolled university students or recent graduates aged 18+ able to commit 10–15 hours per week remotely with reliable internet access.',
      summary:
        'Flexible remote internship enabling students and recent graduates to contribute research, translation, and civic engagement support to UN partner teams.',
      officialLink: 'https://www.unv.org',
      videoUrl: '',
      organizationName: 'United Nations Volunteers',
      organizationId: 'pres-org-unv',
      source: {
        name: 'UN Volunteers Online Service',
        url: 'https://www.unv.org',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-08',
      title: 'Humanitarian Operations & Logistics Field Internship',
      type: 'internships',
      location: 'Kampala',
      country: 'Uganda',
      remoteMode: 'onsite',
      isRemote: false,
      deadlineOffsetDays: 95,
      eligibility:
        'Final-year students or recent graduates in logistics, social sciences, or public administration available for full-time on-site placement.',
      summary:
        'Structured six-month field internship providing hands-on training in supply chain coordination, beneficiary monitoring, and community outreach.',
      officialLink: 'https://reliefweb.int/jobs',
      videoUrl: '',
      organizationName: 'ReliefWeb Humanitarian Network',
      organizationId: 'pres-org-reliefweb',
      source: {
        name: 'ReliefWeb Jobs Board',
        url: 'https://reliefweb.int/jobs',
        dateChecked: checkedToday,
      },
      status: 'published',
    },
    {
      id: 'pres-opp-09',
      title: 'Makerere Innovation Hub Software & UX Internship',
      type: 'internships',
      location: 'Kampala',
      country: 'Uganda',
      remoteMode: 'both',
      isRemote: true,
      deadlineOffsetDays: 24,
      eligibility:
        'Undergraduate computing, software engineering, or design students with a portfolio of academic or community projects.',
      summary:
        'Pending review submission for a hybrid software engineering and UX design internship supporting civic technology prototypes at Makerere Innovation Hub.',
      officialLink: 'https://www.mak.ac.ug',
      videoUrl: '',
      organizationName: 'Makerere University',
      organizationId: 'pres-org-mak',
      source: {
        name: 'Makerere Innovation Hub',
        url: 'https://www.mak.ac.ug',
        dateChecked: checkedToday,
      },
      status: 'pending',
    },
    {
      id: 'pres-opp-10',
      title: 'Commonwealth Postgraduate Study Intake (Fee Check Demo)',
      type: 'education',
      location: 'Kampala',
      country: 'Uganda',
      remoteMode: 'onsite',
      isRemote: false,
      deadlineOffsetDays: 35,
      eligibility:
        'Graduates with second-class upper honours or above; portal lists a standard administrative application fee for transcript verification.',
      summary:
        'Pending listing submitted for moderation check: notice states an official university application fee applies during registration and requires moderator verification.',
      officialLink: 'https://www.mak.ac.ug',
      videoUrl: '',
      organizationName: 'Makerere University',
      organizationId: 'pres-org-mak',
      source: {
        name: 'Makerere Postgraduate School',
        url: 'https://www.mak.ac.ug',
        dateChecked: checkedToday,
      },
      status: 'pending',
    },
  ];
}
