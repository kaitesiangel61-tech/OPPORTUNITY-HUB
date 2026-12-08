import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, CalendarClock, CheckCircle2, Database } from 'lucide-react';
import { formatDeadline, formatOpportunityType } from '../../lib/opportunities';
import type { Opportunity } from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  computeDashboardCounts,
  fetchAllOpportunitiesForStaff,
  getExpiringWithinDays,
} from '../lib/adminOpportunities';
import { useAdminRouter } from '../lib/adminRouter';
import { seedPresentationSampleRecords } from '../lib/sampleRecords';

export const DashboardPage: React.FC = () => {
  const { firebaseUser, profile, isAdmin } = useAdminAuth();
  const { navigate, hrefFor } = useAdminRouter();
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAllOpportunitiesForStaff();
      setItems(list);
    } catch {
      setError('Unable to load dashboard metrics right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleLoadSampleRecords = async () => {
    if (!firebaseUser || !isAdmin || seeding) return;
    setSeeding(true);
    setSeedFeedback(null);
    setSeedError(null);

    try {
      const result = await seedPresentationSampleRecords({
        adminUid: firebaseUser.uid,
        adminName: profile?.displayName || firebaseUser.email || 'Admin',
      });

      if (result.createdOrgs === 0 && result.createdOpps === 0) {
        setSeedFeedback(
          'All presentation sample organizations and opportunities are already loaded in Firestore.'
        );
      } else {
        setSeedFeedback(
          `Loaded ${result.createdOrgs} verified organization(s) and ${result.createdOpps} sample opportunity record(s) (including upcoming 14-day deadlines and pending review items).`
        );
      }
      await loadDashboard();
    } catch {
      setSeedError('Could not load sample records. Please check your admin connection and try again.');
    } finally {
      setSeeding(false);
    }
  };

  const counts = useMemo(() => computeDashboardCounts(items), [items]);
  const expiringSoon = useMemo(() => getExpiringWithinDays(items, 14), [items]);

  const metrics = [
    { label: 'Pending review', value: counts.pending, tone: 'text-amber-800' },
    { label: 'Published', value: counts.published, tone: 'text-[#2E7D4F]' },
    { label: 'Needs changes', value: counts.needsChanges, tone: 'text-amber-800' },
    { label: 'Expired', value: counts.expired, tone: 'text-[#5C4028]' },
    { label: 'Rejected', value: counts.rejected, tone: 'text-red-800' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Dashboard</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Live queue counts and listings with deadlines inside the next 14 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={hrefFor('/review')}
            onClick={(e) => {
              e.preventDefault();
              navigate('/review');
            }}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Open review queue</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
          <a
            href={hrefFor('/add')}
            onClick={(e) => {
              e.preventDefault();
              navigate('/add');
            }}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] inline-flex items-center whitespace-nowrap"
          >
            Add opportunity
          </a>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Status Counts Grid */}
      <section aria-label="Opportunity counts by status" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4"
          >
            <p className="text-xs font-semibold text-[#5C4028] m-0">{m.label}</p>
            <p className={`text-3xl font-bold tabular-nums mt-1.5 mb-0 ${m.tone}`}>
              {loading ? '—' : m.value}
            </p>
          </div>
        ))}
      </section>

      {/* Presentation Sample Data Loader (Admin only) */}
      {isAdmin && (
        <section
          aria-labelledby="sample-records-heading"
          className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] border border-[#2E7D4F]/20 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5 text-[#2E7D4F]" aria-hidden="true" />
              </div>
              <div>
                <h2 id="sample-records-heading" className="text-base font-bold m-0 text-[#3B2818]">
                  Presentation Sample Records
                </h2>
                <p className="text-sm text-[#5C4028] m-0 mt-1">
                  Populate 5 verified organizations and 10 sample opportunities (8 published across Education, Work, and Internships plus 2 pending items for the Review Queue).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLoadSampleRecords}
              disabled={seeding}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {seeding ? 'Loading sample records...' : 'Load sample records'}
            </button>
          </div>

          {seedFeedback && (
            <div
              role="status"
              className="p-3 rounded-lg bg-[#E8F3EC] border border-[#2E7D4F]/25 text-sm text-[#14402A] flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{seedFeedback}</span>
            </div>
          )}

          {seedError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{seedError}</span>
            </div>
          )}
        </section>
      )}

      {/* Deadlines Within 14 Days */}
      <section
        aria-labelledby="expiring-soon-heading"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#5C4028]/14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#2E7D4F]" aria-hidden="true" />
            <h2 id="expiring-soon-heading" className="text-lg font-bold m-0 text-[#3B2818]">
              Deadlines within 14 days
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#5C4028] tabular-nums">
            {loading ? 'Loading...' : `${expiringSoon.length} item(s)`}
          </span>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-[#5C4028]" role="status">
            Loading upcoming deadlines...
          </div>
        ) : expiringSoon.length === 0 ? (
          <div className="p-6 text-sm text-[#5C4028]">
            No pending, needs-changes, or published opportunities have deadlines within the next 14 days.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/15 bg-[#EFE6D8] text-xs font-semibold text-[#5C4028]">
                  <th className="py-2.5 px-4">Title</th>
                  <th className="py-2.5 px-4">Organization</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {expiringSoon.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[#5C4028]/10 last:border-0 hover:bg-[#EFE6D8]/50"
                  >
                    <td className="py-3 px-4 font-semibold text-[#3B2818]">{item.title}</td>
                    <td className="py-3 px-4 text-[#5C4028]">
                      {item.organizationName || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#5C4028]">
                      {formatOpportunityType(item.type)}
                    </td>
                    <td className="py-3 px-4 capitalize text-[#3B2818]/85">
                      {item.status.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums text-amber-800 whitespace-nowrap">
                      {formatDeadline(item.deadline)}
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
