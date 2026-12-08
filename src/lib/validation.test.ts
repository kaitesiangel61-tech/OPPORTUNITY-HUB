import { describe, expect, it } from 'vitest';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  getYouTubeEmbedUrl,
  hasVerifiedSourceFields,
  isValidHttpsUrl,
  isValidIsoCalendarDate,
} from './validation';

describe('Opportunity Hub validation helpers', () => {
  it('enforces summary max length of 400 characters', () => {
    expect(FIELD_LIMITS.OPP_SUMMARY_MAX).toBe(400);
  });

  it('requires https:// for official links', () => {
    expect(isValidHttpsUrl('https://www.chevening.org')).toBe(true);
    expect(isValidHttpsUrl('http://www.chevening.org')).toBe(false);
    expect(isValidHttpsUrl('ftp://example.org/file')).toBe(false);
  });

  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoCalendarDate('2026-12-03')).toBe(true);
    expect(isValidIsoCalendarDate('2026-02-30')).toBe(false);
    expect(isValidIsoCalendarDate('12/03/2026')).toBe(false);
  });

  it('requires source name and valid dateChecked before publishing', () => {
    expect(
      hasVerifiedSourceFields({
        name: 'Official University Portal',
        url: 'https://www.mak.ac.ug',
        dateChecked: '2026-12-03',
      })
    ).toBe(true);
    expect(
      hasVerifiedSourceFields({
        name: 'Official Portal',
        url: '',
        dateChecked: '2026-12-03',
      })
    ).toBe(true);
    expect(
      hasVerifiedSourceFields({
        name: '',
        url: 'https://www.mak.ac.ug',
        dateChecked: '2026-12-03',
      })
    ).toBe(false);
    expect(
      hasVerifiedSourceFields({
        name: 'Official Portal',
        url: 'http://www.mak.ac.ug',
        dateChecked: '2026-12-03',
      })
    ).toBe(false);
    expect(
      hasVerifiedSourceFields({
        name: 'Official Portal',
        url: 'https://www.mak.ac.ug',
        dateChecked: '',
      })
    ).toBe(false);
  });

  it('detects prohibited application, processing, and placement fee phrases', () => {
    expect(
      detectFeeWarnings({
        title: 'Graduate Role',
        summary: 'A small application fee of $20 is required.',
        eligibility: 'Open to all.',
      })
    ).toEqual(['application fee']);

    expect(
      detectFeeWarnings({
        title: 'Placement opportunity',
        summary: 'Candidates pay a processing fee and placement fee.',
        eligibility: '',
      })
    ).toEqual(['processing fee', 'placement fee']);

    expect(
      detectFeeWarnings({
        title: 'Chevening Scholarship',
        summary: 'Fully funded postgraduate award.',
        eligibility: 'No fee to apply.',
      })
    ).toEqual([]);
  });

  it('extracts privacy-enhanced YouTube embed URLs safely', () => {
    expect(getYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    );
    expect(getYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    );
    expect(getYouTubeEmbedUrl('http://youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(getYouTubeEmbedUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});
