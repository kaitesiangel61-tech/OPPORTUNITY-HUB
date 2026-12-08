import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  HelpCircle,
  Loader2,
  Search,
  XCircle,
} from 'lucide-react';
import { formatDeadline, formatOpportunityType } from '../../lib/opportunities';
import { isValidHttpsUrl } from '../../lib/validation';
import type { Opportunity, OpportunityStatus } from '../../types/models';
import { fetchAllOpportunitiesForStaff } from '../lib/adminOpportunities';

type LinkCheckStatus = 'idle' | 'checking' | 'ok' | 'unverified' | 'failed';

interface LinkCheckOutcome {
  status: LinkCheckStatus;
  detail: string;
  checkedAt?: string;
}

async function checkOfficialUrlInBrowser(url: string): Promise<LinkCheckOutcome> {
  if (!isValidHttpsUrl(url)) {
    return {
      status: 'failed',
      detail: 'Invalid URL (must start with https://).',
      checkedAt: new Date().toLocaleTimeString(),
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 7000);

  try {
    // Attempt standard CORS fetch first so exact HTTP codes can be read when permitted.
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'HEAD',
        mode: 'cors',
        redirect: 'follow',
        signal: controller.signal,
      });
      if (res.status === 405 || res.status === 501) {
        res = await fetch(url, {
          method: 'GET',
          mode: 'cors',
          redirect: 'follow',
          signal: controller.signal,
        });
      }
      if (res.ok) {
        return {
          status: 'ok',
          detail: `Loaded (HTTP ${res.status})`,
          checkedAt: new Date().toLocaleTimeString(),
        };
      }
      return {
        status: 'failed',
        detail: `Failed to load (HTTP ${res.status})`,
        checkedAt: new Date().toLocaleTimeString(),
      };
    } catch (corsErr: unknown) {
      if ((corsErr as { name?: string })?.name === 'AbortError') {
        return {
          status: 'failed',
          detail: 'Failed to load (request timed out after 7s).',
          checkedAt: new Date().toLocaleTimeString(),
        };
      }

      // Browser blocked cross-origin status inspection; try opaque no-cors probe.
      try {
        await fetch(url, {
          method: 'GET',
          mode: 'no-cors',
          redirect: 'follow',
          signal: controller.signal,
        });
        return {
          status: 'unverified',
          detail:
            "Could not verify (restricted by target site's browser security settings — open manually).",
          checkedAt: new Date().toLocaleTimeString(),
        };
      } catch (noCorsErr: unknown) {
        const timedOut = (noCorsErr as { name?: string })?.name === 'AbortError';
        return {
          status: 'failed',
          detail: timedOut
            ? 'Failed to load (request timed out after 7s).'
            : 'Failed to load (network error or unreachable host).',
          checkedAt: new Date().toLocaleTimeString(),
        };
      }
    }
  } finally {
    window.clearTimeout(timer);
  }
}

export const LinkCheckHelperPage: React.FC = () => {
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | OpportunityStatus>('published');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [results, setResults] = useState<Record<string, LinkCheckOutcome>>({});
  const [running, setRunning] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await fetchAllOpportunitiesForStaff();
      all.sort((a, b) => (a.deadline?.toMillis?.() ?? 0) - (b.deadline?.toMillis?.() ?? 0));
      setItems(all);
    } catch {
      setError('Unable to load opportunities right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.organizationName,
        item.officialLink,
        item.country,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, statusFilter, searchTerm]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds(new Set(filteredItems.map((i) => i.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleCheckSelected = async () => {
    const toCheck = items.filter((item) => selectedIds.has(item.id));
    if (toCheck.length === 0) return;

    setRunning(true);
    setError(null);

    setResults((prev) => {
      const next = { ...prev };
      for (const item of toCheck) {
        next[item.id] = { status: 'checking', detail: 'Checking link...' };
      }
      return next;
    });

    // Run bounded concurrency of 4 checks at a time
    const queue = [...toCheck];
    const workerCount = Math.min(4, queue.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (queue.length > 0) {
        const nextItem = queue.shift();
        if (!nextItem) break;
        const outcome = await checkOfficialUrlInBrowser(nextItem.officialLink);
        setResults((prev) => ({
          ...prev,
          [nextItem.id]: outcome,
        }));
      }
    });

    await Promise.all(workers);
    setRunning(false);
  };

  const summaryCounts = useMemo(() => {
    let ok = 0;
    let unverified = 0;
    let failed = 0;
    for (const outcome of Object.values(results) as LinkCheckOutcome[]) {
      if (outcome.status === 'ok') ok += 1;
      else if (outcome.status === 'unverified') unverified += 1;
      else if (outcome.status === 'failed') failed += 1;
    }
    return { ok, unverified, failed, total: ok + unverified + failed };
  }, [results]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Link check helper</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Select listings to test their official links. This tool never changes listing status automatically.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || running}
          onClick={() => void loadData()}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] self-start sm:self-auto whitespace-nowrap"
        >
          Refresh list
        </button>
      </div>

      {/* Browser Security Advisory */}
      <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/18 text-xs text-[#3B2818] flex items-start gap-2.5">
        <HelpCircle className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="m-0 leading-relaxed">
          <strong>About browser-based link checks:</strong> Many university, government, and NGO websites block cross-origin browser requests for security. When a site blocks status inspection, the result is labeled{' '}
          <strong>Could not verify</strong>—open the official link manually in a new tab to confirm.
        </p>
      </div>

      {/* Results Summary Strip */}
      {summaryCounts.total > 0 && (
        <section aria-label="Link check summary" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
            <p className="text-xs font-semibold text-[#5C4028] m-0">Checked</p>
            <p className="text-2xl font-bold tabular-nums text-[#3B2818] mt-1 mb-0">{summaryCounts.total}</p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
            <p className="text-xs font-semibold text-[#5C4028] m-0">Loaded</p>
            <p className="text-2xl font-bold tabular-nums text-[#2E7D4F] mt-1 mb-0">
              {summaryCounts.ok}
            </p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
            <p className="text-xs font-semibold text-[#5C4028] m-0">Could not verify</p>
            <p className="text-2xl font-bold tabular-nums text-amber-800 mt-1 mb-0">
              {summaryCounts.unverified}
            </p>
          </div>
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
            <p className="text-xs font-semibold text-[#5C4028] m-0">Failed to load</p>
            <p className="text-2xl font-bold tabular-nums text-red-800 mt-1 mb-0">
              {summaryCounts.failed}
            </p>
          </div>
        </section>
      )}

      {/* Controls Toolbar */}
      <section
        aria-label="Filter and check links"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="linkcheck-search" className="sr-only">
                Search opportunities
              </label>
              <Search
                className="w-4 h-4 text-[#6E5038] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="linkcheck-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title, org, or URL..."
                className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="linkcheck-status" className="sr-only">
                Filter by status
              </label>
              <select
                id="linkcheck-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | OpportunityStatus)}
                className="min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              >
                <option value="published">Published only</option>
                <option value="pending">Pending only</option>
                <option value="needs_changes">Needs changes only</option>
                <option value="all">All statuses</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filteredItems.length === 0 || running}
              onClick={selectAllVisible}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8] disabled:opacity-50"
            >
              Select all visible ({filteredItems.length})
            </button>
            {selectedIds.size > 0 && (
              <button
                type="button"
                disabled={running}
                onClick={clearSelection}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8] disabled:opacity-50"
              >
                Clear ({selectedIds.size})
              </button>
            )}
            <button
              type="button"
              disabled={selectedIds.size === 0 || running}
              onClick={() => void handleCheckSelected()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Checking links...</span>
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4" aria-hidden="true" />
                  <span>Check selected links ({selectedIds.size})</span>
                </>
              )}
            </button>
          </div>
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

      {/* Selection & Link Results Table */}
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5C4028]" role="status">
            Loading opportunities...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C4028]">
            No opportunities match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/14 bg-[#EFE6D8]/90 text-xs font-semibold text-[#5C4028]">
                  <th className="py-2.5 px-4 w-10">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="py-2.5 px-3">Opportunity</th>
                  <th className="py-2.5 px-3">Official Link</th>
                  <th className="py-2.5 px-3">Check Result</th>
                  <th className="py-2.5 px-4 text-right">Manual Open</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((opp) => {
                  const checked = selectedIds.has(opp.id);
                  const outcome = results[opp.id];
                  const safeLink = isValidHttpsUrl(opp.officialLink) ? opp.officialLink : null;

                  return (
                    <tr
                      key={opp.id}
                      className="border-b border-[#5C4028]/12 last:border-0 hover:bg-[#EFE6D8]/50 align-top"
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={running}
                          onChange={() => toggleSelect(opp.id)}
                          aria-label={`Select ${opp.title}`}
                          className="w-4 h-4 accent-[#2E7D4F] mt-0.5 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold m-0 text-[#3B2818]">{opp.title}</p>
                        <p className="text-xs text-[#5C4028] m-0 mt-0.5 capitalize">
                          {formatOpportunityType(opp.type)} · {opp.status.replace('_', ' ')} ·{' '}
                          <span className="tabular-nums">{formatDeadline(opp.deadline)}</span>
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs break-all max-w-xs text-[#5C4028]">
                        {opp.officialLink}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        {!outcome ? (
                          <span className="text-[#6E5038]">Not checked</span>
                        ) : outcome.status === 'checking' ? (
                          <span className="inline-flex items-center gap-1.5 text-[#5C4028] font-semibold">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            <span>Checking...</span>
                          </span>
                        ) : outcome.status === 'ok' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#2E7D4F]">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{outcome.detail}</span>
                            </span>
                            {outcome.checkedAt && (
                              <p className="text-[11px] text-[#6E5038] m-0 tabular-nums">
                                Checked {outcome.checkedAt}
                              </p>
                            )}
                          </div>
                        ) : outcome.status === 'unverified' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-start gap-1 font-semibold text-amber-800">
                              <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{outcome.detail}</span>
                            </span>
                            {outcome.checkedAt && (
                              <p className="text-[11px] text-[#6E5038] m-0 tabular-nums">
                                Checked {outcome.checkedAt}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-start gap-1 font-semibold text-red-800">
                              <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{outcome.detail}</span>
                            </span>
                            {outcome.checkedAt && (
                              <p className="text-[11px] text-[#6E5038] m-0 tabular-nums">
                                Checked {outcome.checkedAt}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {safeLink ? (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 py-1 rounded-md border border-[#5C4028]/25 bg-[#FFFDF9] text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <span>Open link</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-red-800 font-semibold">Invalid URL</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
