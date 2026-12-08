import type { User } from 'firebase/auth';
import type { OpportunityType, RemoteParticipationMode } from '../types/models';
import type { NewOpportunityInput } from './opportunities';

export interface ServerValidationResponse {
  ok: boolean;
  error?: string;
  feeHits?: string[];
  embedUrl?: string | null;
}

export interface ExtractedGroundingSource {
  title: string;
  url: string;
}

export interface ExtractedOpportunityData {
  found: boolean;
  title: string;
  type: OpportunityType;
  location: string;
  country: string;
  remoteMode: RemoteParticipationMode;
  deadlineDate: string;
  organizationName: string;
  summary: string;
  eligibility: string;
  officialLink: string;
  videoUrl: string;
  sources: ExtractedGroundingSource[];
  note: string;
  cached?: boolean;
}

export interface ExtractOpportunityResponse {
  ok: boolean;
  data?: ExtractedOpportunityData;
  error?: string;
}

async function safeParseJson<T>(response: Response): Promise<T | null> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * Validates an opportunity submission through the Express backend with
 * server-verified Firebase ID token authentication.
 */
export async function validateOpportunityOnServer(
  user: User,
  input: NewOpportunityInput
): Promise<ServerValidationResponse> {
  const token = await user.getIdToken();
  const response = await fetch('/api/opportunities/validate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  const data = await safeParseJson<ServerValidationResponse>(response);
  if (!response.ok || !data) {
    return {
      ok: false,
      error: data?.error || 'Server validation failed.',
      feeHits: data?.feeHits,
    };
  }
  return data;
}

/**
 * Calls server-side Gemini search grounding to extract opportunity details
 * from a single search phrase or official URL and pre-fill the submission form.
 */
export async function extractOpportunityWithSearch(
  user: User,
  query: string
): Promise<ExtractOpportunityResponse> {
  const token = await user.getIdToken();
  const response = await fetch('/api/opportunities/extract', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query }),
  });

  const data = await safeParseJson<ExtractOpportunityResponse>(response);
  if (!response.ok || !data?.ok) {
    return {
      ok: false,
      error: data?.error || `Could not extract opportunity details (HTTP ${response.status}).`,
    };
  }
  return data;
}
