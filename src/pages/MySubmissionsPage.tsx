import React, { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchOpportunityById,
  fetchUserSubmissions,
  formatDeadline,
  formatOpportunityType,
  subscribeSavedOpportunityIds,
  toggleSavedOpportunity,
  withdrawPendingSubmission,
} from '../lib/opportunities';
import { useRouter } from '../lib/router';
import type { Opportunity } from '../types/models';

const STATUS_LABELS: Record<Opportunity['status'], string> = {
  pending: 'Pending review',
  needs_changes: 'Changes requested',
  published: 'Published',
  rejected: 'Rejected',
  removed: 'Removed',
  expired: 'Expired',
};

export const MySubmissionsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const { navigate } = useRouter();

  const [submissions, setSubmissions] = useState<Opportunity[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savedItems, setSavedItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadSubmissions = async (uid: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchUserSubmissions(uid);
      setSubmissions(list);
    } catch {
      setError('Unable to load your submissions right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!firebaseUser) return;
    void loadSubmissions(firebaseUser.uid);
    const unsub = subscribeSavedOpportunityIds(firebaseUser.uid, setSavedIds);
    return () => unsub();
  }, [firebaseUser]);

  useEffect(() => {
    let active = true;
    const ids = Array.from(savedIds);
    if (ids.length === 0) {
      setSavedItems([]);
      return;
    }
    Promise.all(ids.map((id) => fetchOpportunityById(id).catch(() => null))).then((results) => {
      if (!active) return;
      setSavedItems(results.filter((x): x is Opportunity => x !== null));
    });
    return () => {
      active = false;
    };
  }, [savedIds]);

  const handleWithdraw = async (id: string) => {
    setBusyId(id);
    try {
      await withdrawPendingSubmission(id);
      setSubmissions((prev) => prev.filter((item) => item.id !== id));
      setConfirmWithdrawId(null);
    } catch {
      setError('Could not withdraw this submission. Only pending submissions can be withdrawn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnsave = async (oppId: string) => {
    if (!firebaseUser) return;
    await toggleSavedOpportunity(firebaseUser.uid, oppId, true);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-[#3B2818]">My submissions</h1>
          <p className="text-sm text-[#5C4028] m-0">
            Track moderation status for your submitted opportunities and withdraw pending entries if needed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/submit')}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] self-start sm:self-auto whitespace-nowrap"
        >
          Submit new
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-[#5C4028]" role="status">
          Loading your submissions...
        </div>
      ) : submissions.length === 0 ? (
        <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 text-center">
          <h2 className="text-xl font-bold mb-2 text-[#3B2818]">No submissions yet</h2>
          <p className="text-sm text-[#5C4028] mb-4">
            Have an official scholarship, job, or internship to share? Submit it for moderator review.
          </p>
          <button
            type="button"
            onClick={() => navigate('/submit')}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A]"
          >
            Submit an opportunity
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {submissions.map((item) => (
            <article
              key={item.id}
              className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 shadow-sm flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#5C4028]/85">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-[#2E7D4F]">
                    {formatOpportunityType(item.type)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {item.location}, {item.country}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Deadline: {formatDeadline(item.deadline)}</span>
                </div>

                <span
                  className={`font-semibold ${
                    item.status === 'published'
                      ? 'text-[#2E7D4F]'
                      : item.status === 'rejected' || item.status === 'removed'
                        ? 'text-red-800'
                        : 'text-[#3B2818]'
                  }`}
                >
                  Status: {STATUS_LABELS[item.status]}
                </span>
              </div>

              <h2 className="text-lg font-bold text-[#3B2818]">
                <a
                  href={`/opportunity/${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/opportunity/${item.id}`);
                  }}
                  className="hover:text-[#2E7D4F] hover:underline underline-offset-4"
                >
                  {item.title}
                </a>
              </h2>

              <p className="text-sm text-[#3B2818]/85 m-0">{item.summary}</p>

              {item.rejectionReason && (
                <div className="p-3 rounded-lg bg-[#EFE6D8] border border-[#5C4028]/18 text-sm text-[#3B2818]">
                  <strong>Moderator note:</strong> {item.rejectionReason}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#5C4028]/12">
                <a
                  href={item.officialLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#2E7D4F] hover:text-[#14402A]"
                >
                  <span>Official page</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>

                {item.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    {confirmWithdrawId === item.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleWithdraw(item.id)}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-60"
                        >
                          {busyId === item.id ? 'Withdrawing...' : 'Confirm withdraw'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmWithdrawId(null)}
                          className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 text-sm font-semibold hover:bg-[#EFE6D8]"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmWithdrawId(item.id)}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg border border-red-300 text-red-800 text-sm font-semibold hover:bg-red-50 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Withdraw pending</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Saved Opportunities Section */}
      <section aria-labelledby="saved-heading" className="space-y-4 pt-4 border-t border-[#5C4028]/15">
        <h2 id="saved-heading" className="text-xl font-bold text-[#3B2818]">
          Saved opportunities ({savedItems.length})
        </h2>
        {savedItems.length === 0 ? (
          <p className="text-sm text-[#5C4028] m-0">
            You have not saved any opportunities yet. Use the Save button on any listing to bookmark it here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedItems.map((saved) => (
              <article
                key={saved.id}
                className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-medium text-[#5C4028] mb-1">
                    {formatOpportunityType(saved.type)} · {saved.location}, {saved.country}
                  </div>
                  <h3 className="text-base font-bold mb-1 text-[#3B2818]">
                    <a
                      href={`/opportunity/${saved.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/opportunity/${saved.id}`);
                      }}
                      className="hover:text-[#2E7D4F] hover:underline"
                    >
                      {saved.title}
                    </a>
                  </h3>
                  <div className="text-xs text-[#5C4028] tabular-nums">
                    Deadline: {formatDeadline(saved.deadline)}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={saved.officialLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center gap-1 text-sm font-semibold text-[#2E7D4F] hover:underline"
                  >
                    <span>Official page</span>
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleUnsave(saved.id)}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8]"
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
