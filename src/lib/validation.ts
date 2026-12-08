/**
 * Validation constants and helpers synchronized verbatim with
 * firebase-blueprint.json and firestore.rules.
 */

export const FIELD_LIMITS = {
  USER_DISPLAY_NAME_MIN: 1,
  USER_DISPLAY_NAME_MAX: 80,
  USER_EMAIL_MAX: 254,
  ORG_NAME_MIN: 2,
  ORG_NAME_MAX: 120,
  ORG_WEBSITE_MIN: 10,
  ORG_WEBSITE_MAX: 300,
  ORG_COUNTRY_MAX: 100,
  ORG_CONTACT_EMAIL_MAX: 254,
  OPP_TITLE_MIN: 3,
  OPP_TITLE_MAX: 150,
  OPP_LOCATION_MIN: 2,
  OPP_LOCATION_MAX: 120,
  OPP_COUNTRY_MIN: 2,
  OPP_COUNTRY_MAX: 100,
  OPP_ELIGIBILITY_MIN: 10,
  OPP_ELIGIBILITY_MAX: 1000,
  OPP_SUMMARY_MIN: 10,
  OPP_SUMMARY_MAX: 400,
  OPP_LINK_MIN: 10,
  OPP_LINK_MAX: 500,
  OPP_VIDEO_MAX: 300,
  OPP_ORG_NAME_MAX: 120,
  SOURCE_NAME_MIN: 2,
  SOURCE_NAME_MAX: 150,
  SOURCE_URL_MAX: 500,
  SOURCE_DATE_MAX: 32,
  REASON_MIN: 3,
  REASON_MAX: 500,
  AUDIT_ACTOR_NAME_MAX: 100,
  AUDIT_TARGET_TITLE_MAX: 200,
  AUDIT_FILENAME_MAX: 200,
  CSV_MAX_ROWS: 5000,
} as const;

export const PATTERNS = {
  HTTPS_URL: /^https:\/\/.+/,
  YOUTUBE_URL: /^https:\/\/(www\.|m\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\/.+/,
  VALID_ID: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;

export const PROHIBITED_FEE_PHRASES = [
  'application fee',
  'processing fee',
  'placement fee',
] as const;

/**
 * Returns matched fee-related warning phrases found across opportunity text.
 * Opportunity Hub rejects listings that require applicants to pay a fee.
 */
export function detectFeeWarnings(fields: {
  title?: string;
  summary?: string;
  eligibility?: string;
}): string[] {
  const combined = `${fields.title ?? ''} ${fields.summary ?? ''} ${fields.eligibility ?? ''}`.toLowerCase();
  return PROHIBITED_FEE_PHRASES.filter((phrase) => combined.includes(phrase));
}

/**
 * Extracts a safe YouTube embed URL from a youtube.com or youtu.be link.
 * Returns null if the link is empty or cannot be parsed cleanly.
 */
export function getYouTubeEmbedUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!PATTERNS.YOUTUBE_URL.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    let videoId = '';
    if (parsed.hostname.includes('youtu.be')) {
      videoId = parsed.pathname.replace(/^\//, '').split('/')[0] ?? '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] ?? '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] ?? '';
    } else {
      videoId = parsed.searchParams.get('v') ?? '';
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return null;
    }
    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.length >= FIELD_LIMITS.OPP_LINK_MIN &&
    trimmed.length <= FIELD_LIMITS.OPP_LINK_MAX &&
    PATTERNS.HTTPS_URL.test(trimmed)
  );
}

export function isValidIsoCalendarDate(value: string): boolean {
  const trimmed = value.trim();
  if (!PATTERNS.ISO_DATE.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function hasVerifiedSourceFields(source?: {
  name?: string;
  url?: string;
  dateChecked?: string;
} | null): boolean {
  if (!source) return false;
  const name = (source.name ?? '').trim();
  const url = (source.url ?? '').trim();
  const dateChecked = (source.dateChecked ?? '').trim();
  if (name.length < FIELD_LIMITS.SOURCE_NAME_MIN || name.length > FIELD_LIMITS.SOURCE_NAME_MAX) {
    return false;
  }
  if (url !== '' && !isValidHttpsUrl(url)) {
    return false;
  }
  return isValidIsoCalendarDate(dateChecked);
}
