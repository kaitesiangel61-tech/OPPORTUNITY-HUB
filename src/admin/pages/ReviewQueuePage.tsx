import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  formatDeadline,
  formatOpportunityType,
  formatRemoteParticipation,
  isDeadlineExpired,
} from '../../lib/opportunities';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  hasVerifiedSourceFields,
  isValidHttpsUrl,
} from '../../lib/validation';
import type { Opportunity, OpportunitySource, Organization } from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  approveOpportunityWithSource,
  fetchAdminOrganizations,
  fetchReviewQueueOpportunities,
  reviewDecisionWithReason,
} from '../lib/adminOpportunities';
import { useAdminRouter } from '../lib/adminRouter';

type QueueFilter = 'all' | 'pending' | 'needs_changes';

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatOriginLabel(origin?: Opportunity['importedFrom']): string {
  if (origin === 'csv') return 'CSV import';
  if (origin === 'manual') return 'Manual entry';
  if (origin === 'submission') return 'Public submission';
  return 'Standard entry';
}

export const ReviewQueuePage: React.FC = () => {
  const { firebaseUser, profile } = useAdminAuth();
  const { navigate } = useAdminRouter();

  const [items, setItems] = useState<Opportunity[]>([]);
  const [orgsMap, setOrgsMap] = useState<Record<string, Organization>>({});
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [sourceEdits, setSourceEdits] = useState<Record<string, OpportunitySource>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [queueItems, orgList] = await Promise.all([
        fetchReviewQueueOpportunities(),
        fetchAdminOrganizations(),
      ]);
      const orgRecord: Record<string, Organization> = {};
      for (const org of orgList) {
        orgRecord[org.id] = org;
      }
      setOrgsMap(orgRecord);
      setItems(queueItems);

      const initialSources: Record<string, OpportunitySource> = {};
      for (const item of queueItems) {
        initialSources[item.id] = {
          name: item.source?.name ?? '',
          url: item.source?.url ?? '',
          dateChecked: item.source?.dateChecked ?? '',
        };
      }
      setSourceEdits(initialSources);
    } catch {
      setError('Unable to load the review queue right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.organizationName,
        item.location,
        item.country,
        item.source?.name,
        item.summary,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, filter, searchTerm]);

  const pendingCount = useMemo(
    () => items.filter((i) => i.status === 'pending').length,
    [items]
  );
  const needsChangesCount = useMemo(
    () => items.filter((i) => i.status === 'needs_changes').length,
    [items]
  );

  const updateSourceField = (
    oppId: string,
    field: keyof OpportunitySource,
    value: string
  ) => {
    setSourceEdits((prev) => ({
      ...prev,
      [oppId]: {
        name: prev[oppId]?.name ?? '',
        url: prev[oppId]?.url ?? '',
        dateChecked: prev[oppId]?.dateChecked ?? '',
        [field]: value,
      },
    }));
  };

  const handleApprove = async (opp: Opportunity) => {
    if (!firebaseUser) return;
    setError(null);
    setStatusMessage(null);

    const source = sourceEdits[opp.id] ?? {
      name: opp.source?.name ?? '',
      url: opp.source?.url ?? '',
      dateChecked: opp.source?.dateChecked ?? '',
    };

    if (!hasVerifiedSourceFields(source)) {
      setError(
        `Cannot approve "${opp.title}": Source name (at least 2 characters) and Date checked (YYYY-MM-DD) must be filled in first.`
      );
      return;
    }

    setBusyId(opp.id);
    try {
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      await approveOpportunityWithSource({
        opportunity: opp,
        source,
        staffUid: firebaseUser.uid,
        staffName,
        note: reasons[opp.id]?.trim() || undefined,
      });

      setItems((prev) => prev.filter((item) => item.id !== opp.id));
      setStatusMessage(`Approved and published "${opp.title}". Audit log recorded.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not approve this opportunity.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (
    opp: Opportunity,
    decision: 'needs_changes' | 'rejected'
  ) => {
    if (!firebaseUser) return;
    setError(null);
    setStatusMessage(null);

    const reason = (reasons[opp.id] ?? '').trim();
    if (reason.length < FIELD_LIMITS.REASON_MIN) {
      setError(
        `Please enter a reason of at least ${FIELD_LIMITS.REASON_MIN} characters for "${opp.title}" before selecting ${decision === 'rejected' ? 'Reject' : 'Request changes'}.`
      );
      return;
    }

    setBusyId(opp.id);
    try {
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      await reviewDecisionWithReason({
        opportunity: opp,
        decision,
        reason,
        source: sourceEdits[opp.id],
        staffUid: firebaseUser.uid,
        staffName,
      });

      if (decision === 'rejected') {
        setItems((prev) => prev.filter((item) => item.id !== opp.id));
      } else {
        setItems((prev) =>
          prev.map((item) =>
            item.id === opp.id
              ? {
                  ...item,
                  status: 'needs_changes',
                  rejectionReason: reason,
                  source: sourceEdits[opp.id] ?? item.source,
                }
              : item
          )
        );
      }

      setStatusMessage(
        `${decision === 'rejected' ? 'Rejected' : 'Marked needs changes on'} "${opp.title}". Audit log recorded.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update listing status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Review queue</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Inspect every field, open the official source link, verify source name and date checked, then approve, request changes, or reject.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/guide')}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] whitespace-nowrap"
          >
            Moderator guide
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadQueue()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] whitespace-nowrap"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter queue by status"
          className="inline-flex items-center p-1 rounded-lg bg-[#FFFDF9] border border-[#5C4028]/18 self-start"
        >
          {(
            [
              { id: 'all', label: `All (${items.length})` },
              { id: 'pending', label: `Pending (${pendingCount})` },
              { id: 'needs_changes', label: `Needs changes (${needsChangesCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#14402A] text-white'
                  : 'text-[#5C4028] hover:bg-[#EFE6D8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <label htmlFor="review-search" className="sr-only">
            Search review queue
          </label>
          <Search
            className="w-4 h-4 text-[#6E5038] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="review-search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search title, org, country..."
            className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5FAE6E]/60 text-sm text-[#3B2818] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-8 text-center text-sm text-[#5C4028]" role="status">
          Loading review queue...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-8 text-center space-y-2">
          <h2 className="text-lg font-bold m-0 text-[#3B2818]">No items waiting in this queue</h2>
          <p className="text-sm text-[#5C4028] m-0">
            {items.length === 0
              ? 'All pending and needs-changes opportunities have been reviewed.'
              : 'No matching entries found for your current search or filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredItems.map((opp) => {
            const feeHits = detectFeeWarnings({
              title: opp.title,
              summary: opp.summary,
              eligibility: opp.eligibility,
            });
            const expired = isDeadlineExpired(opp.deadline);
            const orgVerified = Boolean(
              opp.organizationId && orgsMap[opp.organizationId]?.verified
            );
            const currentSource = sourceEdits[opp.id] ?? {
              name: opp.source?.name ?? '',
              url: opp.source?.url ?? '',
              dateChecked: opp.source?.dateChecked ?? '',
            };
            const sourceReadyForApprove = hasVerifiedSourceFields(currentSource);
            const safeOfficialLink = isValidHttpsUrl(opp.officialLink)
              ? opp.officialLink
              : null;
            const isBusy = busyId === opp.id;

            return (
              <article
                key={opp.id}
                className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-5 sm:p-6 space-y-5"
              >
                {/* Header & Kicker */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#5C4028]">
                      <span className="text-[#2E7D4F]">
                        {formatOpportunityType(opp.type)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          opp.status === 'needs_changes'
                            ? 'text-amber-800'
                            : 'text-[#3B2818]'
                        }
                      >
                        Status: {opp.status.replace('_', ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Origin: {formatOriginLabel(opp.importedFrom)}</span>
                      {orgVerified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#2E7D4F]">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Verified org
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-xl font-bold m-0 text-[#3B2818]">{opp.title}</h2>
                    <p className="text-sm text-[#5C4028] m-0">
                      Organization:{' '}
                      <strong className="text-[#3B2818]">{opp.organizationName || 'Not specified'}</strong>
                    </p>
                  </div>

                  {safeOfficialLink && (
                    <a
                      href={safeOfficialLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#5C4028] text-[#FAF5EE] text-sm font-semibold hover:bg-[#3B2818] inline-flex items-center gap-1.5 self-start whitespace-nowrap shrink-0"
                    >
                      <span>Open official link</span>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {/* Advisories */}
                {(feeHits.length > 0 || expired || opp.rejectionReason) && (
                  <div className="space-y-2">
                    {feeHits.length > 0 && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
                        <AlertTriangle
                          className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <strong>Fee disclosure detected:</strong> Mentions{' '}
                          {feeHits.join(', ')}. Verify against the official page before approving.
                        </span>
                      </div>
                    )}
                    {expired && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
                        <AlertTriangle
                          className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <strong>Past deadline:</strong> Deadline ({formatDeadline(opp.deadline)}) has passed.
                        </span>
                      </div>
                    )}
                    {opp.rejectionReason && (
                      <div className="p-3 rounded-lg bg-[#EFE6D8] border border-[#5C4028]/18 text-xs text-[#3B2818]">
                        <strong>Previous review note:</strong> {opp.rejectionReason}
                      </div>
                    )}
                  </div>
                )}

                {/* Full Field Grid */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-3 border-y border-[#5C4028]/15 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-[#6E5038]">Location</dt>
                    <dd className="font-semibold text-[#3B2818] mt-0.5">{opp.location}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#6E5038]">Country</dt>
                    <dd className="font-semibold text-[#3B2818] mt-0.5">{opp.country}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#6E5038]">Remote participation</dt>
                    <dd className="font-semibold text-[#3B2818] mt-0.5">{formatRemoteParticipation(opp)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#6E5038]">Deadline</dt>
                    <dd
                      className={`font-semibold tabular-nums mt-0.5 ${
                        expired ? 'text-red-800' : 'text-[#3B2818]'
                      }`}
                    >
                      {formatDeadline(opp.deadline)}
                    </dd>
                  </div>
                </dl>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs font-semibold text-[#6E5038] m-0 mb-1">
                      Summary ({opp.summary.length}/400 chars)
                    </p>
                    <p className="m-0 text-[#3B2818]/90 whitespace-pre-line leading-relaxed">
                      {opp.summary}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#6E5038] m-0 mb-1">
                      Eligibility
                    </p>
                    <p className="m-0 text-[#3B2818]/90 whitespace-pre-line leading-relaxed">
                      {opp.eligibility}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs text-[#5C4028]">
                  <div className="break-all">
                    <span className="font-semibold text-[#3B2818]">Official URL: </span>
                    {safeOfficialLink ? (
                      <a
                        href={safeOfficialLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2E7D4F] hover:text-[#14402A] underline"
                      >
                        {safeOfficialLink}
                      </a>
                    ) : (
                      <span className="text-red-800">{opp.officialLink || 'Missing'}</span>
                    )}
                  </div>
                  <div className="break-all">
                    <span className="font-semibold text-[#3B2818]">Video URL: </span>
                    {opp.videoUrl ? (
                      <a
                        href={opp.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2E7D4F] hover:text-[#14402A] underline"
                      >
                        {opp.videoUrl}
                      </a>
                    ) : (
                      <span>None provided</span>
                    )}
                  </div>
                </div>

                {/* Source Information (Required before Approving) */}
                <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#3B2818] m-0">
                      Source verification (Source name and Date checked required to approve)
                    </p>
                    <button
                      type="button"
                      onClick={() => updateSourceField(opp.id, 'dateChecked', getTodayIso())}
                      className="text-xs font-semibold text-[#2E7D4F] hover:text-[#14402A] underline"
                    >
                      Set date checked to today
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor={`src-name-${opp.id}`}
                        className="block text-xs font-semibold text-[#3B2818] mb-1"
                      >
                        Source name <span className="text-red-700">*</span>
                      </label>
                      <input
                        id={`src-name-${opp.id}`}
                        type="text"
                        maxLength={FIELD_LIMITS.SOURCE_NAME_MAX}
                        value={currentSource.name}
                        onChange={(e) => updateSourceField(opp.id, 'name', e.target.value)}
                        placeholder="Official organization portal"
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`src-url-${opp.id}`}
                        className="block text-xs font-semibold text-[#3B2818] mb-1"
                      >
                        Source URL (optional, https://)
                      </label>
                      <input
                        id={`src-url-${opp.id}`}
                        type="url"
                        maxLength={FIELD_LIMITS.SOURCE_URL_MAX}
                        value={currentSource.url}
                        onChange={(e) => updateSourceField(opp.id, 'url', e.target.value)}
                        placeholder="https://..."
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`src-date-${opp.id}`}
                        className="block text-xs font-semibold text-[#3B2818] mb-1"
                      >
                        Date checked <span className="text-red-700">*</span>
                      </label>
                      <input
                        id={`src-date-${opp.id}`}
                        type="date"
                        value={currentSource.dateChecked}
                        onChange={(e) => updateSourceField(opp.id, 'dateChecked', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818] tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Review Reason & Actions */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label
                      htmlFor={`review-reason-${opp.id}`}
                      className="block text-xs font-semibold text-[#3B2818] mb-1"
                    >
                      Review reason / note (required for Request changes or Reject)
                    </label>
                    <input
                      id={`review-reason-${opp.id}`}
                      type="text"
                      maxLength={FIELD_LIMITS.REASON_MAX}
                      value={reasons[opp.id] ?? ''}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [opp.id]: e.target.value }))
                      }
                      placeholder="Explain what needs fixing or why this listing is rejected..."
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy || !sourceReadyForApprove}
                      onClick={() => void handleApprove(opp)}
                      className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>{isBusy ? 'Processing...' : 'Approve & publish'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(opp, 'needs_changes')}
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-amber-400 bg-amber-50 text-amber-950 text-sm font-semibold hover:bg-amber-100 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Request changes</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(opp, 'rejected')}
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-red-300 bg-red-50 text-red-900 text-sm font-semibold hover:bg-red-100 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Reject</span>
                    </button>

                    {!sourceReadyForApprove && (
                      <span className="text-xs text-[#5C4028]">
                        Fill in Source name &amp; Date checked above to enable approval.
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
