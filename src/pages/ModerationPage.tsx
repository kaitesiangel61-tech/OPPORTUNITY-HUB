import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Edit3, ExternalLink, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  approveOpportunity,
  editOpportunityAsModerator,
  fetchModerationOpportunities,
  fetchRecentAuditLogs,
  removeOpportunity,
  requestChangesOrRejectOpportunity,
  type ModeratorEditInput,
} from '../lib/moderation';
import {
  formatDeadline,
  formatOpportunityType,
  formatRemoteParticipation,
  remoteModeToIsRemote,
  resolveRemoteMode,
} from '../lib/opportunities';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  isValidHttpsUrl,
  PATTERNS,
} from '../lib/validation';
import type { AuditLogEntry, Opportunity, OpportunityType } from '../types/models';

type ModerationTab = 'pending' | 'needs_changes' | 'published' | 'audit';

export const ModerationPage: React.FC = () => {
  const { firebaseUser } = useAuth();

  const [tab, setTab] = useState<ModerationTab>('pending');
  const [items, setItems] = useState<Opportunity[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [editForm, setEditForm] = useState<ModeratorEditInput | null>(null);

  const loadTab = useCallback(async (selectedTab: ModerationTab) => {
    setLoading(true);
    setError(null);
    try {
      if (selectedTab === 'audit') {
        const logs = await fetchRecentAuditLogs(50);
        setAuditLogs(logs);
      } else {
        const list = await fetchModerationOpportunities(selectedTab);
        setItems(list);
      }
    } catch {
      setError('Unable to load moderation data right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTab(tab);
  }, [tab, loadTab]);

  const handleApprove = async (opp: Opportunity) => {
    if (!firebaseUser) return;
    setBusyId(opp.id);
    setError(null);
    setStatusMessage(null);
    try {
      await approveOpportunity(opp, firebaseUser.uid);
      setItems((prev) => prev.filter((x) => x.id !== opp.id));
      setStatusMessage(`Approved "${opp.title}" and recorded an audit log entry.`);
    } catch {
      setError('Could not approve this listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (opp: Opportunity, decision: 'needs_changes' | 'rejected') => {
    if (!firebaseUser) return;
    const reason = (reasons[opp.id] || '').trim();
    if (reason.length < FIELD_LIMITS.REASON_MIN) {
      setError(`Please enter a reason (at least ${FIELD_LIMITS.REASON_MIN} characters) before continuing.`);
      return;
    }

    setBusyId(opp.id);
    setError(null);
    setStatusMessage(null);
    try {
      await requestChangesOrRejectOpportunity(opp.id, firebaseUser.uid, decision, reason);
      setItems((prev) => prev.filter((x) => x.id !== opp.id));
      setStatusMessage(
        `${decision === 'rejected' ? 'Rejected' : 'Requested changes on'} "${opp.title}" and recorded an audit log entry.`
      );
    } catch {
      setError('Could not update listing status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (opp: Opportunity) => {
    if (!firebaseUser) return;
    const reason = (reasons[opp.id] || '').trim() || 'Removed by moderator';

    setBusyId(opp.id);
    setError(null);
    setStatusMessage(null);
    try {
      await removeOpportunity(opp.id, firebaseUser.uid, reason);
      setItems((prev) => prev.filter((x) => x.id !== opp.id));
      setStatusMessage(`Removed "${opp.title}" and recorded an audit log entry.`);
    } catch {
      setError('Could not remove listing.');
    } finally {
      setBusyId(null);
    }
  };

  const startEdit = (opp: Opportunity) => {
    const d = opp.deadline?.toDate ? opp.deadline.toDate() : new Date();
    const yyyyMmDd = d.toISOString().slice(0, 10);
    setEditingOpp(opp);
    setEditForm({
      title: opp.title,
      type: opp.type,
      location: opp.location,
      country: opp.country,
      isRemote: opp.isRemote,
      remoteMode: resolveRemoteMode(opp),
      deadlineDate: yyyyMmDd,
      eligibility: opp.eligibility,
      summary: opp.summary,
      officialLink: opp.officialLink,
      videoUrl: opp.videoUrl,
      organizationName: opp.organizationName,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !editingOpp || !editForm) return;

    if (!isValidHttpsUrl(editForm.officialLink)) {
      setError('Official link must start with https://.');
      return;
    }
    if (
      editForm.videoUrl.trim() &&
      !PATTERNS.YOUTUBE_URL.test(editForm.videoUrl.trim())
    ) {
      setError('Video URL must be a valid https://youtube.com or https://youtu.be link.');
      return;
    }
    if (editForm.summary.trim().length > FIELD_LIMITS.OPP_SUMMARY_MAX) {
      setError(`Summary must be ${FIELD_LIMITS.OPP_SUMMARY_MAX} characters or fewer.`);
      return;
    }

    setBusyId(editingOpp.id);
    setError(null);
    try {
      await editOpportunityAsModerator(editingOpp, firebaseUser.uid, editForm);
      setEditingOpp(null);
      setEditForm(null);
      setStatusMessage(`Saved edits to "${editForm.title}" and recorded an audit log entry.`);
      await loadTab(tab);
    } catch {
      setError('Could not save edits.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: ModerationTab; label: string }[] = [
    { id: 'pending', label: 'Pending queue' },
    { id: 'needs_changes', label: 'Changes requested' },
    { id: 'published', label: 'Published listings' },
    { id: 'audit', label: 'Audit log' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-[#3B2818]">Moderation queue</h1>
        <p className="text-sm text-[#5C4028] m-0">
          Review submitted opportunities, verify zero-fee compliance, edit details, and log every decision.
        </p>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Moderation sections" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold border whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-[#14402A] text-white border-[#14402A]'
                : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Inline Editor Modal / Panel */}
      {editingOpp && editForm && (
        <section
          aria-labelledby="edit-listing-heading"
          className="bg-[#FFFDF9] border border-[#2E7D4F] rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 id="edit-listing-heading" className="text-xl font-bold text-[#3B2818]">
            Edit listing: {editingOpp.title}
          </h2>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-title" className="block text-sm font-semibold mb-1">
                  Title
                </label>
                <input
                  id="edit-title"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.OPP_TITLE_MAX}
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
              <div>
                <label htmlFor="edit-type" className="block text-sm font-semibold mb-1">
                  Type
                </label>
                <select
                  id="edit-type"
                  value={editForm.type}
                  onChange={(e) => setEditForm({ ...editForm, type: e.target.value as OpportunityType })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                >
                  <option value="education">Education</option>
                  <option value="work">Work</option>
                  <option value="internships">Internships</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-location" className="block text-sm font-semibold mb-1">
                  Location
                </label>
                <input
                  id="edit-location"
                  type="text"
                  required
                  value={editForm.location}
                  onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
              <div>
                <label htmlFor="edit-country" className="block text-sm font-semibold mb-1">
                  Country
                </label>
                <input
                  id="edit-country"
                  type="text"
                  required
                  value={editForm.country}
                  onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
              <div>
                <label htmlFor="edit-deadline" className="block text-sm font-semibold mb-1">
                  Deadline
                </label>
                <input
                  id="edit-deadline"
                  type="date"
                  required
                  value={editForm.deadlineDate}
                  onChange={(e) => setEditForm({ ...editForm, deadlineDate: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
              <div>
                <label htmlFor="edit-org" className="block text-sm font-semibold mb-1">
                  Organization name
                </label>
                <input
                  id="edit-org"
                  type="text"
                  maxLength={FIELD_LIMITS.OPP_ORG_NAME_MAX}
                  value={editForm.organizationName}
                  onChange={(e) => setEditForm({ ...editForm, organizationName: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold mb-1.5">Remote participation</span>
              <div
                role="group"
                aria-label="Remote participation"
                className="grid grid-cols-3 gap-2 max-w-md p-1 rounded-xl border border-[#5C4028]/20 bg-[#EFE6D8]"
              >
                {(
                  [
                    { value: 'onsite', label: 'On-site' },
                    { value: 'remote', label: 'Remote' },
                    { value: 'both', label: 'Both' },
                  ] as const
                ).map((opt) => {
                  const active = editForm.remoteMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setEditForm({
                          ...editForm,
                          remoteMode: opt.value,
                          isRemote: remoteModeToIsRemote(opt.value),
                        })
                      }
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#2E7D4F] text-white'
                          : 'text-[#3B2818]/85 hover:bg-[#FFFDF9]/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="edit-summary" className="block text-sm font-semibold mb-1">
                Summary ({editForm.summary.length} / {FIELD_LIMITS.OPP_SUMMARY_MAX})
              </label>
              <textarea
                id="edit-summary"
                rows={3}
                maxLength={FIELD_LIMITS.OPP_SUMMARY_MAX}
                value={editForm.summary}
                onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
              />
            </div>

            <div>
              <label htmlFor="edit-eligibility" className="block text-sm font-semibold mb-1">
                Eligibility
              </label>
              <textarea
                id="edit-eligibility"
                rows={3}
                maxLength={FIELD_LIMITS.OPP_ELIGIBILITY_MAX}
                value={editForm.eligibility}
                onChange={(e) => setEditForm({ ...editForm, eligibility: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-link" className="block text-sm font-semibold mb-1">
                  Official link (https://)
                </label>
                <input
                  id="edit-link"
                  type="url"
                  required
                  value={editForm.officialLink}
                  onChange={(e) => setEditForm({ ...editForm, officialLink: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
              <div>
                <label htmlFor="edit-video" className="block text-sm font-semibold mb-1">
                  YouTube explainer URL
                </label>
                <input
                  id="edit-video"
                  type="url"
                  value={editForm.videoUrl}
                  onChange={(e) => setEditForm({ ...editForm, videoUrl: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busyId === editingOpp.id}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A]"
              >
                Save changes
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingOpp(null);
                  setEditForm(null);
                }}
                className="min-h-[44px] px-5 py-2 rounded-lg border border-[#5C4028]/25 font-semibold hover:bg-[#EFE6D8]"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-[#5C4028]" role="status">
          Loading...
        </div>
      ) : tab === 'audit' ? (
        auditLogs.length === 0 ? (
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 text-sm text-[#5C4028]">
            No audit log entries recorded yet.
          </div>
        ) : (
          <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/18 bg-[#EFE6D8]">
                  <th className="py-3 px-4 font-semibold">Time</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Target ID</th>
                  <th className="py-3 px-4 font-semibold">Actor UID</th>
                  <th className="py-3 px-4 font-semibold">Reason</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((entry) => (
                  <tr key={entry.id} className="border-b border-[#5C4028]/10 last:border-b-0">
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                      {entry.createdAt?.toDate
                        ? entry.createdAt.toDate().toLocaleString()
                        : 'Pending'}
                    </td>
                    <td className="py-3 px-4 font-semibold">{entry.action}</td>
                    <td className="py-3 px-4 font-mono text-xs">{entry.targetId}</td>
                    <td className="py-3 px-4 font-mono text-xs">{entry.actorId}</td>
                    <td className="py-3 px-4">{entry.reason || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : items.length === 0 ? (
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-8 text-center text-sm text-[#5C4028]">
          No listings in this queue right now.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((opp) => {
            const feeHits = detectFeeWarnings({
              title: opp.title,
              summary: opp.summary,
              eligibility: opp.eligibility,
            });
            const isBusy = busyId === opp.id;

            return (
              <article
                key={opp.id}
                className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
              >
                {feeHits.length > 0 && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 border border-red-400 text-sm text-red-950 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong>Fee warning:</strong> Text contains{' '}
                      <span className="font-semibold">{feeHits.join(', ')}</span>. Listings that ask applicants for a fee must be rejected.
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4028]">
                  <div>
                    <span className="font-semibold text-[#2E7D4F]">
                      {formatOpportunityType(opp.type)}
                    </span>{' '}
                    · {opp.location}, {opp.country} · {formatRemoteParticipation(opp)} ·{' '}
                    <span className="tabular-nums">Deadline: {formatDeadline(opp.deadline)}</span>
                  </div>
                  <span className="font-mono">ID: {opp.id}</span>
                </div>

                <div>
                  <h2 className="text-xl font-bold mb-1 text-[#3B2818]">{opp.title}</h2>
                  {opp.organizationName && (
                    <p className="text-sm font-medium text-[#5C4028] mb-2">
                      Organization: {opp.organizationName}
                    </p>
                  )}
                  <p className="text-sm text-[#3B2818]/90 mb-2">{opp.summary}</p>
                  <p className="text-sm text-[#5C4028] m-0">
                    <strong>Eligibility:</strong> {opp.eligibility}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <a
                    href={opp.officialLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center gap-1.5 font-semibold text-[#2E7D4F] hover:underline"
                  >
                    <span>Verify official link</span>
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                  {opp.videoUrl && (
                    <a
                      href={opp.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-1.5 font-semibold text-[#5C4028] hover:underline"
                    >
                      <span>Check video URL</span>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {/* Reason input & Actions */}
                <div className="pt-3 border-t border-[#5C4028]/12 space-y-3">
                  <div>
                    <label htmlFor={`reason-${opp.id}`} className="block text-sm font-semibold mb-1">
                      Reason (required for Request changes or Reject)
                    </label>
                    <input
                      id={`reason-${opp.id}`}
                      type="text"
                      maxLength={FIELD_LIMITS.REASON_MAX}
                      value={reasons[opp.id] ?? ''}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [opp.id]: e.target.value }))
                      }
                      placeholder="Explain what needs fixing or why the listing is rejected..."
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {tab !== 'published' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(opp)}
                        className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
                      >
                        Approve
                      </button>
                    )}

                    {tab !== 'published' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(opp, 'needs_changes')}
                        className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/30 text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] disabled:opacity-60"
                      >
                        Request changes
                      </button>
                    )}

                    {tab !== 'published' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(opp, 'rejected')}
                        className="min-h-[44px] px-4 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(opp)}
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-4 h-4" aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    {tab === 'published' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRemove(opp)}
                        className="min-h-[44px] px-4 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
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
