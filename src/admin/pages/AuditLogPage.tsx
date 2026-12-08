import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, History, Search } from 'lucide-react';
import type { AuditAction, AuditLogEntry } from '../../types/models';
import {
  AUDIT_ACTION_LABELS,
  fetchAuditLogEntries,
  formatAuditActionLabel,
} from '../lib/adminAudit';

function toLocalIsoDate(ts: AuditLogEntry['createdAt'] | undefined): string {
  if (!ts?.toDate) return '';
  const d = ts.toDate();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const AuditLogPage: React.FC = () => {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditAction>('all');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAuditLogEntries(500);
      setEntries(list);
    } catch {
      setError('Unable to load the audit log right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredEntries = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return entries.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) {
        return false;
      }

      const entryIso = toLocalIsoDate(entry.createdAt);
      if (fromDate && (!entryIso || entryIso < fromDate)) {
        return false;
      }
      if (toDate && (!entryIso || entryIso > toDate)) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        entry.actorName ?? '',
        entry.actorId,
        entry.targetTitle ?? '',
        entry.targetId,
        entry.fileName ?? '',
        entry.reason,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, userSearch, fromDate, toDate, actionFilter]);

  const hasFilters = Boolean(userSearch || fromDate || toDate || actionFilter !== 'all');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Audit log</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Read-only record of every moderation, import, organization, and role action. Audit entries cannot be edited or deleted.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadLogs()}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] self-start sm:self-auto whitespace-nowrap"
        >
          Refresh
        </button>
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="Search audit log by user, action, and date"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <label htmlFor="audit-user-search" className="block text-xs font-semibold text-[#3B2818] mb-1">
              Search by user or record
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#6E5038] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="audit-user-search"
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Name, UID, record, or reason..."
                className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="audit-from-date" className="block text-xs font-semibold text-[#3B2818] mb-1">
              From date
            </label>
            <input
              id="audit-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818] tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="audit-to-date" className="block text-xs font-semibold text-[#3B2818] mb-1">
              To date
            </label>
            <input
              id="audit-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818] tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="audit-action-filter" className="block text-xs font-semibold text-[#3B2818] mb-1">
              Action
            </label>
            <select
              id="audit-action-filter"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value as 'all' | AuditAction)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            >
              <option value="all">All actions</option>
              {(Object.keys(AUDIT_ACTION_LABELS) as AuditAction[]).map((actionKey) => (
                <option key={actionKey} value={actionKey}>
                  {AUDIT_ACTION_LABELS[actionKey]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4028] tabular-nums">
          <span>
            Showing {filteredEntries.length} of {entries.length} log entries
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setUserSearch('');
                setFromDate('');
                setToDate('');
                setActionFilter('all');
              }}
              className="font-semibold text-[#2E7D4F] hover:text-[#14402A] underline"
            >
              Reset filters
            </button>
          )}
        </div>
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

      {/* Read-only Audit Table */}
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5C4028]" role="status">
            Loading audit log...
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <History className="w-8 h-8 text-[#8B5E34]/60 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold m-0 text-[#3B2818]">No audit entries match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/14 bg-[#EFE6D8]/90 text-xs font-semibold text-[#5C4028]">
                  <th className="py-2.5 px-4">When</th>
                  <th className="py-2.5 px-3">Who</th>
                  <th className="py-2.5 px-3">What</th>
                  <th className="py-2.5 px-3">Which record</th>
                  <th className="py-2.5 px-4">Reason &amp; details</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-[#5C4028]/12 last:border-0 hover:bg-[#EFE6D8]/50 align-top"
                  >
                    <td className="py-3 px-4 text-xs tabular-nums whitespace-nowrap text-[#5C4028]">
                      {entry.createdAt?.toDate
                        ? entry.createdAt.toDate().toLocaleString()
                        : 'Pending'}
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-xs font-semibold m-0 text-[#3B2818]">
                        {entry.actorName || 'Staff member'}
                      </p>
                      <p className="font-mono text-[11px] text-[#6E5038] m-0 mt-0.5 break-all">
                        {entry.actorId}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap text-[#3B2818]">
                      {formatAuditActionLabel(entry.action)}
                    </td>
                    <td className="py-3 px-3">
                      {entry.targetTitle && (
                        <p className="text-xs font-semibold m-0 text-[#3B2818]">{entry.targetTitle}</p>
                      )}
                      {entry.fileName && (
                        <p className="text-xs text-[#2E7D4F] font-semibold m-0 mt-0.5">
                          {entry.fileName}
                          {typeof entry.rowCount === 'number'
                            ? ` (${entry.rowCount} rows)`
                            : ''}
                        </p>
                      )}
                      <p className="font-mono text-[11px] text-[#6E5038] m-0 mt-0.5 break-all">
                        {entry.targetId}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#3B2818]/90">
                      {entry.reason || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
