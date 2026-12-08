import { collection, doc, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { remoteModeToIsRemote } from '../../lib/opportunities';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  isValidHttpsUrl,
  isValidIsoCalendarDate,
} from '../../lib/validation';
import type {
  OpportunityType,
  Organization,
  RemoteParticipationMode,
} from '../../types/models';

export const CSV_REQUIRED_COLUMNS = [
  'title',
  'type',
  'location',
  'country',
  'is_remote',
  'deadline',
  'eligibility',
  'summary',
  'official_link',
  'source_name',
  'source_url',
  'date_checked',
  'organization',
] as const;

export type CsvColumnName = (typeof CSV_REQUIRED_COLUMNS)[number];

export interface ParsedCsvRow {
  rowNumber: number; // 1-based data row index (excluding header), or CSV line number
  lineNumber: number;
  raw: Record<CsvColumnName, string>;
  normalized?: {
    title: string;
    type: OpportunityType;
    location: string;
    country: string;
    isRemote: boolean;
    remoteMode: RemoteParticipationMode;
    deadlineDate: string;
    eligibility: string;
    summary: string;
    officialLink: string;
    sourceName: string;
    sourceUrl: string;
    dateChecked: string;
    organizationName: string;
    organizationId: string | null;
  };
  errors: string[];
  warnings: string[];
  isValid: boolean;
}

export interface CsvParseResult {
  headerError: string | null;
  rows: ParsedCsvRow[];
  validCount: number;
  invalidCount: number;
}

/**
 * RFC 4180 CSV parser supporting quoted fields, embedded commas, escaped quotes (""), and CRLF/LF.
 */
export function parseCsvRecords(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];

    if (inQuotes) {
      if (ch === '"') {
        const next = cleanText[i + 1];
        if (next === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (cleanText[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    records.push(currentRow);
  }

  // Drop trailing blank lines
  return records.filter((row) => row.some((cell) => cell.trim() !== ''));
}

function parseRemoteMode(value: string): RemoteParticipationMode | null {
  const normalized = value.trim().toLowerCase();
  if (['both', 'hybrid'].includes(normalized)) return 'both';
  if (['true', 'yes', 'y', '1', 'remote'].includes(normalized)) return 'remote';
  if (['false', 'no', 'n', '0', 'onsite', 'on-site', 'in-person'].includes(normalized)) {
    return 'onsite';
  }
  return null;
}

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function validateOpportunityCsv(
  csvText: string,
  organizations: Organization[] = []
): CsvParseResult {
  const records = parseCsvRecords(csvText);
  if (records.length === 0) {
    return {
      headerError: 'The uploaded CSV file is empty.',
      rows: [],
      validCount: 0,
      invalidCount: 0,
    };
  }

  const rawHeaders = records[0].map((h) => h.trim().toLowerCase());
  const missingHeaders = CSV_REQUIRED_COLUMNS.filter((col) => !rawHeaders.includes(col));
  if (missingHeaders.length > 0) {
    return {
      headerError: `Missing required CSV column(s): ${missingHeaders.join(', ')}. Download the template to see the exact column names.`,
      rows: [],
      validCount: 0,
      invalidCount: 0,
    };
  }

  const dataRows = records.slice(1);
  if (dataRows.length === 0) {
    return {
      headerError: 'The CSV contains headers but no data rows.',
      rows: [],
      validCount: 0,
      invalidCount: 0,
    };
  }

  if (dataRows.length > FIELD_LIMITS.CSV_MAX_ROWS) {
    return {
      headerError: `CSV exceeds the maximum limit of ${FIELD_LIMITS.CSV_MAX_ROWS} rows per import.`,
      rows: [],
      validCount: 0,
      invalidCount: 0,
    };
  }

  const headerIndexMap = new Map<CsvColumnName, number>();
  for (const col of CSV_REQUIRED_COLUMNS) {
    headerIndexMap.set(col, rawHeaders.indexOf(col));
  }

  const orgByName = new Map<string, Organization>();
  for (const org of organizations) {
    orgByName.set(org.name.trim().toLowerCase(), org);
  }

  const todayIso = getTodayIso();
  const parsedRows: ParsedCsvRow[] = [];

  for (let i = 0; i < dataRows.length; i += 1) {
    const cells = dataRows[i];
    const raw = {} as Record<CsvColumnName, string>;
    for (const col of CSV_REQUIRED_COLUMNS) {
      const idx = headerIndexMap.get(col) ?? -1;
      raw[col] = idx >= 0 && idx < cells.length ? cells[idx].trim() : '';
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!raw.title) {
      errors.push('Missing title.');
    } else if (
      raw.title.length < FIELD_LIMITS.OPP_TITLE_MIN ||
      raw.title.length > FIELD_LIMITS.OPP_TITLE_MAX
    ) {
      errors.push(
        `Title must be ${FIELD_LIMITS.OPP_TITLE_MIN}–${FIELD_LIMITS.OPP_TITLE_MAX} characters.`
      );
    }

    const normalizedType = raw.type.toLowerCase();
    if (!['education', 'work', 'internships'].includes(normalizedType)) {
      errors.push(
        `Unknown type "${raw.type || '(empty)'}" (must be education, work, or internships).`
      );
    }

    if (
      raw.location.length < FIELD_LIMITS.OPP_LOCATION_MIN ||
      raw.location.length > FIELD_LIMITS.OPP_LOCATION_MAX
    ) {
      errors.push(
        `Location must be ${FIELD_LIMITS.OPP_LOCATION_MIN}–${FIELD_LIMITS.OPP_LOCATION_MAX} characters.`
      );
    }

    if (
      raw.country.length < FIELD_LIMITS.OPP_COUNTRY_MIN ||
      raw.country.length > FIELD_LIMITS.OPP_COUNTRY_MAX
    ) {
      errors.push(
        `Country must be ${FIELD_LIMITS.OPP_COUNTRY_MIN}–${FIELD_LIMITS.OPP_COUNTRY_MAX} characters.`
      );
    }

    const remoteMode = parseRemoteMode(raw.is_remote);
    if (remoteMode === null) {
      errors.push(
        `Invalid is_remote "${raw.is_remote || '(empty)'}" (use on-site/no, remote/yes, or both).`
      );
    }

    if (!isValidIsoCalendarDate(raw.deadline)) {
      errors.push(`Invalid deadline date "${raw.deadline || '(empty)'}" (expected YYYY-MM-DD).`);
    } else if (raw.deadline < todayIso) {
      warnings.push(`Deadline (${raw.deadline}) is in the past.`);
    }

    if (
      raw.eligibility.length < FIELD_LIMITS.OPP_ELIGIBILITY_MIN ||
      raw.eligibility.length > FIELD_LIMITS.OPP_ELIGIBILITY_MAX
    ) {
      errors.push(
        `Eligibility must be ${FIELD_LIMITS.OPP_ELIGIBILITY_MIN}–${FIELD_LIMITS.OPP_ELIGIBILITY_MAX} characters.`
      );
    }

    if (
      raw.summary.length < FIELD_LIMITS.OPP_SUMMARY_MIN ||
      raw.summary.length > FIELD_LIMITS.OPP_SUMMARY_MAX
    ) {
      errors.push(
        `Summary must be ${FIELD_LIMITS.OPP_SUMMARY_MIN}–${FIELD_LIMITS.OPP_SUMMARY_MAX} characters (got ${raw.summary.length}).`
      );
    }

    if (!isValidHttpsUrl(raw.official_link)) {
      errors.push('Official link must start with https:// (10–500 characters).');
    }

    if (raw.source_name.length > FIELD_LIMITS.SOURCE_NAME_MAX) {
      errors.push(`Source name exceeds ${FIELD_LIMITS.SOURCE_NAME_MAX} characters.`);
    }

    if (raw.source_url !== '' && !isValidHttpsUrl(raw.source_url)) {
      errors.push('Source URL must start with https:// when provided.');
    }

    if (raw.date_checked !== '' && !isValidIsoCalendarDate(raw.date_checked)) {
      errors.push(`Invalid date_checked "${raw.date_checked}" (expected YYYY-MM-DD).`);
    }

    if (raw.organization.length > FIELD_LIMITS.OPP_ORG_NAME_MAX) {
      errors.push(`Organization exceeds ${FIELD_LIMITS.OPP_ORG_NAME_MAX} characters.`);
    }

    const feeHits = detectFeeWarnings({
      title: raw.title,
      summary: raw.summary,
      eligibility: raw.eligibility,
    });
    if (feeHits.length > 0) {
      warnings.push(`Mentions fee phrase(s): ${feeHits.join(', ')}.`);
    }

    const isValid = errors.length === 0;
    const matchedOrg = raw.organization
      ? orgByName.get(raw.organization.toLowerCase()) ?? null
      : null;

    parsedRows.push({
      rowNumber: i + 1,
      lineNumber: i + 2,
      raw,
      normalized: isValid
        ? {
            title: raw.title,
            type: normalizedType as OpportunityType,
            location: raw.location,
            country: raw.country,
            isRemote: remoteMode ? remoteModeToIsRemote(remoteMode) : false,
            remoteMode: remoteMode ?? 'onsite',
            deadlineDate: raw.deadline,
            eligibility: raw.eligibility,
            summary: raw.summary,
            officialLink: raw.official_link,
            sourceName: raw.source_name,
            sourceUrl: raw.source_url,
            dateChecked: raw.date_checked,
            organizationName: matchedOrg ? matchedOrg.name : raw.organization,
            organizationId: matchedOrg ? matchedOrg.id : null,
          }
        : undefined,
      errors,
      warnings,
      isValid,
    });
  }

  const validCount = parsedRows.filter((r) => r.isValid).length;
  return {
    headerError: null,
    rows: parsedRows,
    validCount,
    invalidCount: parsedRows.length - validCount,
  };
}

export async function commitCsvPendingImport(params: {
  validRows: ParsedCsvRow[];
  fileName: string;
  staffUid: string;
  staffName: string;
}): Promise<{ importedCount: number; batchId: string }> {
  const { validRows, fileName, staffUid, staffName } = params;
  const rowsToImport = validRows.filter((r) => r.isValid && r.normalized);
  if (rowsToImport.length === 0) {
    throw new Error('No valid rows are available to import.');
  }

  const cleanFileName = fileName.trim().slice(0, FIELD_LIMITS.AUDIT_FILENAME_MAX) || 'import.csv';
  const batchId = `csv_${Date.now()}`;
  const CHUNK_SIZE = 450;

  try {
    for (let start = 0; start < rowsToImport.length; start += CHUNK_SIZE) {
      const chunk = rowsToImport.slice(start, start + CHUNK_SIZE);
      const isLastChunk = start + CHUNK_SIZE >= rowsToImport.length;
      const batch = writeBatch(db);

      for (const row of chunk) {
        const item = row.normalized!;
        const oppRef = doc(collection(db, 'opportunities'));
        const deadlineObj = new Date(`${item.deadlineDate}T23:59:59`);

        batch.set(oppRef, {
          title: item.title,
          type: item.type,
          location: item.location,
          country: item.country,
          isRemote: item.isRemote,
          remoteMode: item.remoteMode,
          deadline: Timestamp.fromDate(deadlineObj),
          eligibility: item.eligibility,
          summary: item.summary,
          officialLink: item.officialLink,
          videoUrl: '',
          organizationName: item.organizationName,
          organizationId: item.organizationId,
          source: {
            name: item.sourceName,
            url: item.sourceUrl,
            dateChecked: item.dateChecked,
          },
          importedFrom: 'csv',
          status: 'pending',
          rejectionReason: null,
          submittedBy: staffUid,
          reviewedBy: null,
          publishedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (isLastChunk) {
        const logRef = doc(collection(db, 'auditLog'));
        batch.set(logRef, {
          actorId: staffUid,
          actorName: staffName.slice(0, FIELD_LIMITS.AUDIT_ACTOR_NAME_MAX),
          action: 'bulk_import',
          targetId: batchId,
          targetTitle: cleanFileName,
          fileName: cleanFileName,
          rowCount: rowsToImport.length,
          reason: `Imported ${rowsToImport.length} pending row(s) from ${cleanFileName}`,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
    }

    return {
      importedCount: rowsToImport.length,
      batchId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'opportunities');
  }
}

export const CSV_TEMPLATE_CONTENT = `${CSV_REQUIRED_COLUMNS.join(',')}\n`;

export const CSV_SAMPLE_CONTENT = [
  CSV_REQUIRED_COLUMNS.join(','),
  '"SAMPLE Chevening Postgraduate Award","education","London","United Kingdom","false","2027-11-01","SAMPLE entry: check official Chevening portal for current cycle eligibility and degree requirements.","SAMPLE listing for CSV validation testing. Links to the official Chevening scholarships website.","https://www.chevening.org","Chevening Official Portal","https://www.chevening.org","2026-12-03","Chevening Scholarships"',
  '"SAMPLE UN Volunteers Online Assignment","work","Global","Global","true","2027-08-15","SAMPLE entry: open to adults meeting language and technical requirements listed on UNV.","SAMPLE remote assignment entry referencing the official United Nations Volunteers platform.","https://www.unv.org","UN Volunteers Portal","https://www.unv.org","2026-12-03","United Nations Volunteers"',
  '"SAMPLE Uganda Public Service Graduate Role","work","Kampala","Uganda","false","2027-07-31","SAMPLE entry: Ugandan graduates meeting Public Service Commission criteria.","SAMPLE civil service listing pointing to the official Public Service Commission portal.","https://psc.go.ug","Public Service Commission Uganda","https://psc.go.ug","2026-12-03","Public Service Commission Uganda"',
  '"SAMPLE Makerere University Research Internship","internships","Kampala","Uganda","false","2027-09-30","SAMPLE entry: enrolled undergraduate or postgraduate students verified via Makerere University.","SAMPLE academic internship record referencing the official Makerere University website.","https://www.mak.ac.ug","Makerere University Portal","https://www.mak.ac.ug","2026-12-03","Makerere University"',
  '"SAMPLE ReliefWeb Humanitarian Field Internship","internships","Nairobi","Kenya","true","2027-10-15","SAMPLE entry: recent graduates in humanitarian affairs, public health, or logistics.","SAMPLE humanitarian internship listing pointing to ReliefWeb jobs board.","https://reliefweb.int/jobs","ReliefWeb Jobs","https://reliefweb.int/jobs","2026-12-03","ReliefWeb"',
].join('\n') + '\n';

export function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
