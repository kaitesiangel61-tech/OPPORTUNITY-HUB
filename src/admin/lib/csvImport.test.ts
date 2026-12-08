import { describe, expect, it } from 'vitest';
import {
  CSV_SAMPLE_CONTENT,
  CSV_TEMPLATE_CONTENT,
  parseCsvRecords,
  validateOpportunityCsv,
} from './csvImport';

describe('Opportunity Hub Admin CSV import validation', () => {
  it('parses quoted fields with commas and escaped quotes', () => {
    const records = parseCsvRecords('a,b\n"hello, world","quoted ""inner"""\n');
    expect(records).toEqual([
      ['a', 'b'],
      ['hello, world', 'quoted "inner"'],
    ]);
  });

  it('validates the 5-row SAMPLE CSV cleanly with zero row errors', () => {
    const result = validateOpportunityCsv(CSV_SAMPLE_CONTENT);
    expect(result.headerError).toBeNull();
    expect(result.rows).toHaveLength(5);
    expect(result.validCount).toBe(5);
    expect(result.invalidCount).toBe(0);
    expect(result.rows.every((r) => r.raw.title.startsWith('SAMPLE'))).toBe(true);
  });

  it('flags missing headers when uploading an incomplete template', () => {
    const result = validateOpportunityCsv('title,type\nSAMPLE Item,education\n');
    expect(result.headerError).toContain('Missing required CSV column(s)');
  });

  it('flags row-level errors for missing title, http link, invalid date, unknown type, and >400 summary', () => {
    const csv = [
      CSV_TEMPLATE_CONTENT.trim(),
      '"","fellowship","Kampala","Uganda","maybe","2027-02-30","Short","Too short","http://example.org","Portal","http://bad.org","bad-date","Org"',
      `"SAMPLE Valid Row","education","Kampala","Uganda","yes","2027-06-30","Open to final-year students.","${'A'.repeat(401)}","https://www.mak.ac.ug","Portal","https://www.mak.ac.ug","2026-12-03","Makerere"`,
    ].join('\n');

    const result = validateOpportunityCsv(csv);
    expect(result.headerError).toBeNull();
    expect(result.validCount).toBe(0);
    expect(result.invalidCount).toBe(2);

    const row1Errors = result.rows[0].errors.join(' ');
    expect(row1Errors).toContain('Missing title');
    expect(row1Errors).toContain('Unknown type');
    expect(row1Errors).toContain('Invalid is_remote');
    expect(row1Errors).toContain('Invalid deadline date');
    expect(row1Errors).toContain('Official link must start with https://');
    expect(row1Errors).toContain('Source URL must start with https://');
    expect(row1Errors).toContain('Invalid date_checked');

    const row2Errors = result.rows[1].errors.join(' ');
    expect(row2Errors).toContain('Summary must be 10–400 characters');
  });

  it('supports onsite, remote, and both participation values in is_remote column', () => {
    const csv = [
      CSV_TEMPLATE_CONTENT.trim(),
      '"SAMPLE On-site","education","Kampala","Uganda","on-site","2027-06-30","Open to applicants meeting requirements.","A valid sample opportunity summary here.","https://www.mak.ac.ug","Portal","https://www.mak.ac.ug","2026-12-03","Makerere"',
      '"SAMPLE Remote","work","Global","Global","remote","2027-06-30","Open to applicants meeting requirements.","A valid sample opportunity summary here.","https://www.unv.org","Portal","https://www.unv.org","2026-12-03","UNV"',
      '"SAMPLE Both","internships","Nairobi","Kenya","both","2027-06-30","Open to applicants meeting requirements.","A valid sample opportunity summary here.","https://reliefweb.int/jobs","Portal","https://reliefweb.int/jobs","2026-12-03","ReliefWeb"',
    ].join('\n');

    const result = validateOpportunityCsv(csv);
    expect(result.validCount).toBe(3);
    expect(result.rows[0].normalized?.remoteMode).toBe('onsite');
    expect(result.rows[0].normalized?.isRemote).toBe(false);
    expect(result.rows[1].normalized?.remoteMode).toBe('remote');
    expect(result.rows[1].normalized?.isRemote).toBe(true);
    expect(result.rows[2].normalized?.remoteMode).toBe('both');
    expect(result.rows[2].normalized?.isRemote).toBe(true);
  });
});
