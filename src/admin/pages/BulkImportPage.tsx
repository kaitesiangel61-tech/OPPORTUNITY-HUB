import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { Organization } from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import { fetchAdminOrganizations } from '../lib/adminOpportunities';
import { useAdminRouter } from '../lib/adminRouter';
import {
  commitCsvPendingImport,
  CSV_REQUIRED_COLUMNS,
  CSV_SAMPLE_CONTENT,
  CSV_TEMPLATE_CONTENT,
  type CsvParseResult,
  triggerCsvDownload,
  validateOpportunityCsv,
} from '../lib/csvImport';

type PreviewFilter = 'all' | 'errors' | 'valid';

export const BulkImportPage: React.FC = () => {
  const { firebaseUser, profile } = useAdminAuth();
  const { navigate } = useAdminRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all');

  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<{
    importedCount: number;
    fileName: string;
    skippedInvalid: number;
  } | null>(null);

  useEffect(() => {
    fetchAdminOrganizations()
      .then(setOrganizations)
      .catch(() => {
        // Non-blocking: CSV rows will simply import with organizationId: null
      });
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setImportSuccess(null);

    if (file.size > 2 * 1024 * 1024) {
      setError('CSV file must be 2 MB or smaller.');
      return;
    }

    try {
      const text = await file.text();
      const result = validateOpportunityCsv(text, organizations);
      setSelectedFileName(file.name);
      setParseResult(result);
      setPreviewFilter(result.invalidCount > 0 ? 'all' : 'valid');
    } catch {
      setError('Could not read the uploaded CSV file.');
    }
  };

  const filteredRows = useMemo(() => {
    if (!parseResult) return [];
    if (previewFilter === 'errors') return parseResult.rows.filter((r) => !r.isValid);
    if (previewFilter === 'valid') return parseResult.rows.filter((r) => r.isValid);
    return parseResult.rows;
  }, [parseResult, previewFilter]);

  const warningCount = useMemo(
    () => (parseResult ? parseResult.rows.filter((r) => r.warnings.length > 0).length : 0),
    [parseResult]
  );

  const handleImportValid = async () => {
    if (!firebaseUser || !parseResult || parseResult.validCount === 0) return;
    setError(null);
    setImportSuccess(null);
    setImporting(true);

    try {
      const validRows = parseResult.rows.filter((r) => r.isValid);
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      const { importedCount } = await commitCsvPendingImport({
        validRows,
        fileName: selectedFileName || 'import.csv',
        staffUid: firebaseUser.uid,
        staffName,
      });

      setImportSuccess({
        importedCount,
        fileName: selectedFileName || 'import.csv',
        skippedInvalid: parseResult.invalidCount,
      });
      setParseResult(null);
      setSelectedFileName('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to import CSV rows.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Bulk import (CSV)</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Validate every row before saving. Only valid rows are imported, and every imported row enters the review queue as pending.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerCsvDownload('opportunity-hub-import-template.csv', CSV_TEMPLATE_CONTENT)
            }
            className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download CSV template</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerCsvDownload('opportunity-hub-sample-import.csv', CSV_SAMPLE_CONTENT)
            }
            className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Download 5-row SAMPLE CSV</span>
          </button>
        </div>
      </div>

      {/* Upload Box */}
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold m-0 text-[#3B2818]">Upload CSV file</h2>
            <p className="text-xs text-[#5C4028] m-0">
              Required columns:{' '}
              <span className="font-mono">{CSV_REQUIRED_COLUMNS.join(', ')}</span>
            </p>
          </div>

          <div className="shrink-0">
            <label
              htmlFor="csv-upload-input"
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{selectedFileName ? 'Choose another CSV' : 'Select CSV file'}</span>
            </label>
            <input
              ref={fileInputRef}
              id="csv-upload-input"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
          </div>
        </div>

        {selectedFileName && (
          <p className="text-xs text-[#5C4028] m-0">
            Loaded file: <strong className="text-[#3B2818]">{selectedFileName}</strong>
          </p>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {parseResult?.headerError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{parseResult.headerError}</span>
        </div>
      )}

      {importSuccess && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5FAE6E]/60 text-sm text-[#3B2818] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold m-0">
                Imported {importSuccess.importedCount} row(s) as pending from {importSuccess.fileName}
              </p>
              <p className="text-xs text-[#5C4028] m-0 mt-0.5">
                Audit log entry created.{importSuccess.skippedInvalid > 0 ? ` Skipped ${importSuccess.skippedInvalid} invalid row(s).` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/review')}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#2E7D4F] text-white text-xs font-semibold hover:bg-[#14402A] whitespace-nowrap"
            >
              Open review queue
            </button>
            <button
              type="button"
              onClick={() => navigate('/audit')}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-xs font-semibold hover:bg-[#F5EFE6] whitespace-nowrap"
            >
              View audit log
            </button>
          </div>
        </div>
      )}

      {/* Preview Table */}
      {parseResult && !parseResult.headerError && (
        <section className="space-y-4">
          {/* Validation Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
              <p className="text-xs font-semibold text-[#5C4028] m-0">Total rows</p>
              <p className="text-2xl font-bold tabular-nums text-[#3B2818] mt-1 mb-0">{parseResult.rows.length}</p>
            </div>
            <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
              <p className="text-xs font-semibold text-[#5C4028] m-0">Valid (ready)</p>
              <p className="text-2xl font-bold tabular-nums text-[#2E7D4F] mt-1 mb-0">
                {parseResult.validCount}
              </p>
            </div>
            <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
              <p className="text-xs font-semibold text-[#5C4028] m-0">Row errors</p>
              <p className="text-2xl font-bold tabular-nums text-red-800 mt-1 mb-0">
                {parseResult.invalidCount}
              </p>
            </div>
            <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
              <p className="text-xs font-semibold text-[#5C4028] m-0">Rows with warnings</p>
              <p className="text-2xl font-bold tabular-nums text-amber-800 mt-1 mb-0">
                {warningCount}
              </p>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter preview rows"
              className="inline-flex items-center p-1 rounded-lg bg-[#FFFDF9] border border-[#5C4028]/18 self-start"
            >
              {(
                [
                  { id: 'all', label: `All (${parseResult.rows.length})` },
                  { id: 'errors', label: `Errors (${parseResult.invalidCount})` },
                  { id: 'valid', label: `Valid (${parseResult.validCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={previewFilter === tab.id}
                  onClick={() => setPreviewFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                    previewFilter === tab.id
                      ? 'bg-[#14402A] text-white'
                      : 'text-[#5C4028] hover:bg-[#EFE6D8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={parseResult.validCount === 0 || importing}
              onClick={() => void handleImportValid()}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-50 whitespace-nowrap"
            >
              {importing
                ? 'Importing valid rows...'
                : `Import ${parseResult.validCount} valid row(s) as pending`}
            </button>
          </div>

          {/* Table */}
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#5C4028]/14 bg-[#EFE6D8]/90 text-xs font-semibold text-[#5C4028]">
                    <th className="py-2.5 px-3 w-16">Row</th>
                    <th className="py-2.5 px-3 w-28">Validation</th>
                    <th className="py-2.5 px-3">Title &amp; Organization</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Country</th>
                    <th className="py-2.5 px-3">Deadline</th>
                    <th className="py-2.5 px-3">Details / Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={`border-b border-[#5C4028]/12 last:border-0 align-top ${
                        row.isValid ? 'hover:bg-[#EFE6D8]/50' : 'bg-red-50/40'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-[#6E5038]">
                        #{row.rowNumber}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E7D4F]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-800">
                            <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Error
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold m-0 text-[#3B2818]">
                          {row.raw.title || <span className="text-red-700 italic">(missing)</span>}
                        </p>
                        {row.raw.organization && (
                          <p className="text-xs text-[#5C4028] m-0 mt-0.5">
                            {row.raw.organization}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs capitalize text-[#3B2818]">
                        {row.raw.type || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#3B2818]">{row.raw.country || '—'}</td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums whitespace-nowrap text-[#3B2818]">
                        {row.raw.deadline || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs space-y-1">
                        {row.errors.length > 0 && (
                          <ul className="m-0 pl-4 text-red-800 space-y-0.5">
                            {row.errors.map((err, idx) => (
                              <li key={idx}>{err}</li>
                            ))}
                          </ul>
                        )}
                        {row.warnings.length > 0 && (
                          <p className="m-0 text-amber-800 flex items-start gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{row.warnings.join(' ')}</span>
                          </p>
                        )}
                        {row.isValid && row.warnings.length === 0 && (
                          <span className="text-[#5C4028]">Ready for pending queue</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
