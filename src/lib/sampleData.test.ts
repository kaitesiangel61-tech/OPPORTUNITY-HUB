import { describe, expect, it } from 'vitest';
import {
  buildPresentationOpportunities,
  PRESENTATION_ORGANIZATIONS,
} from './sampleData';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  hasVerifiedSourceFields,
  isValidHttpsUrl,
  PATTERNS,
} from './validation';

describe('Presentation sample dataset', () => {
  it('defines valid verified organizations matching Firestore blueprint rules', () => {
    expect(PRESENTATION_ORGANIZATIONS.length).toBe(5);
    for (const org of PRESENTATION_ORGANIZATIONS) {
      expect(PATTERNS.VALID_ID.test(org.id)).toBe(true);
      expect(org.name.length).toBeGreaterThanOrEqual(FIELD_LIMITS.ORG_NAME_MIN);
      expect(org.name.length).toBeLessThanOrEqual(FIELD_LIMITS.ORG_NAME_MAX);
      expect(isValidHttpsUrl(org.website)).toBe(true);
      expect(org.country.length).toBeLessThanOrEqual(FIELD_LIMITS.ORG_COUNTRY_MAX);
      expect(PATTERNS.EMAIL.test(org.contactEmail)).toBe(true);
      expect(org.verified).toBe(true);
    }
  });

  it('defines 10 rules-compliant opportunities covering all categories, modes, 14-day deadlines, and pending queue items', () => {
    const opps = buildPresentationOpportunities(new Date('2026-12-08T10:00:00Z'));
    const orgIds = new Set(PRESENTATION_ORGANIZATIONS.map((o) => o.id));

    expect(opps.length).toBe(10);

    for (const opp of opps) {
      expect(PATTERNS.VALID_ID.test(opp.id)).toBe(true);
      expect(orgIds.has(opp.organizationId)).toBe(true);
      expect(opp.title.length).toBeGreaterThanOrEqual(FIELD_LIMITS.OPP_TITLE_MIN);
      expect(opp.title.length).toBeLessThanOrEqual(FIELD_LIMITS.OPP_TITLE_MAX);
      expect(opp.summary.length).toBeGreaterThanOrEqual(FIELD_LIMITS.OPP_SUMMARY_MIN);
      expect(opp.summary.length).toBeLessThanOrEqual(FIELD_LIMITS.OPP_SUMMARY_MAX);
      expect(opp.eligibility.length).toBeGreaterThanOrEqual(FIELD_LIMITS.OPP_ELIGIBILITY_MIN);
      expect(opp.eligibility.length).toBeLessThanOrEqual(FIELD_LIMITS.OPP_ELIGIBILITY_MAX);
      expect(isValidHttpsUrl(opp.officialLink)).toBe(true);
      expect(hasVerifiedSourceFields(opp.source)).toBe(true);
      expect(opp.remoteMode === 'onsite' ? !opp.isRemote : opp.isRemote).toBe(true);
    }

    const published = opps.filter((o) => o.status === 'published');
    const pending = opps.filter((o) => o.status === 'pending');
    expect(published.length).toBe(8);
    expect(pending.length).toBe(2);

    // Expiring within 14 days
    const within14Days = published.filter((o) => o.deadlineOffsetDays <= 14);
    expect(within14Days.length).toBe(2);

    // Covers all 3 categories and all 3 remote modes among published listings
    expect(new Set(published.map((o) => o.type))).toEqual(
      new Set(['education', 'work', 'internships'])
    );
    expect(new Set(published.map((o) => o.remoteMode))).toEqual(
      new Set(['onsite', 'remote', 'both'])
    );

    // Published items carry zero fee-warning triggers; one pending item demos the fee check
    expect(published.every((o) => detectFeeWarnings(o).length === 0)).toBe(true);
    expect(pending.some((o) => detectFeeWarnings(o).length > 0)).toBe(true);
  });
});
