import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'visitor' | 'contributor' | 'moderator' | 'admin';

export type OpportunityType = 'education' | 'work' | 'internships';

export type RemoteParticipationMode = 'onsite' | 'remote' | 'both';

export type OpportunityStatus =
  | 'pending'
  | 'needs_changes'
  | 'published'
  | 'rejected'
  | 'removed'
  | 'expired';

export type OpportunityImportOrigin = 'manual' | 'csv' | 'submission';

export type AuditAction =
  | 'create'
  | 'approve'
  | 'request_changes'
  | 'reject'
  | 'remove'
  | 'edit'
  | 'expire'
  | 'bulk_import'
  | 'role_change'
  | 'verify_org'
  | 'create_org'
  | 'edit_org';

export interface OpportunitySource {
  name: string;
  url: string;
  dateChecked: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  role: UserRole;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface Organization {
  id: string;
  name: string;
  website: string;
  country?: string;
  verified: boolean;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrganizationWithContact extends Organization {
  contactEmail?: string;
}

export interface Opportunity {
  id: string;
  title: string;
  type: OpportunityType;
  location: string;
  country: string;
  isRemote: boolean;
  remoteMode?: RemoteParticipationMode;
  deadline: Timestamp;
  eligibility: string;
  summary: string;
  officialLink: string;
  videoUrl: string;
  organizationName: string;
  organizationId: string | null;
  source?: OpportunitySource;
  importedFrom?: OpportunityImportOrigin;
  status: OpportunityStatus;
  rejectionReason: string | null;
  submittedBy: string;
  reviewedBy: string | null;
  publishedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SavedOpportunity {
  id: string;
  uid: string;
  opportunityId: string;
  createdAt: Timestamp;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName?: string;
  action: AuditAction;
  targetId: string;
  targetTitle?: string;
  reason: string;
  fileName?: string;
  rowCount?: number;
  createdAt: Timestamp;
}
