import type { User } from 'firebase/auth';
import type { NewOpportunityInput } from './opportunities';

export interface ServerValidationResponse {
  ok: boolean;
  error?: string;
  feeHits?: string[];
  embedUrl?: string | null;
}

/**
 * Validates an opportunity submission through the Express backend with
 * server-verified Firebase ID token authentication and zero-fee enforcement.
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

  const data = (await response.json()) as ServerValidationResponse;
  if (!response.ok) {
    return {
      ok: false,
      error: data.error || 'Server validation failed.',
      feeHits: data.feeHits,
    };
  }
  return data;
}
