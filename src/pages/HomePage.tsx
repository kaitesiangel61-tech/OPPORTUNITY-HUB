import React, { useEffect, useMemo, useState } from 'react';
import { Search, AlertCircle } from 'lucide-react';
import { OpportunityCard, type HomeViewMode } from '../components/OpportunityCard';
import { OpportunityMediaImage } from '../components/OpportunityMediaImage';
import { useAuth } from '../context/AuthContext';
import {
  fetchOrganizationsMap,
  fetchPublishedOpportunities,
  resolveRemoteMode,
  subscribeSavedOpportunityIds,
  toggleSavedOpportunity,
} from '../lib/opportunities';
import { useRouter } from '../lib/router';
import { getYouTubeEmbedUrl } from '../lib/validation';
import type { Opportunity, OpportunityType, Organization } from '../types/models';

type TypeFilter = 'all' | OpportunityType;

export const HomePage: React.FC = () => {
  const { firebaseUser, isVerifiedUser } = useAuth();
  const { navigate } = useRouter();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [orgsMap, setOrgsMap] = useState<Record<string, Organization>>({});
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [viewMode, setViewMode] = useState<HomeViewMode>('combined');
  const [showExpired, setShowExpired] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([fetchPublishedOpportunities(showExpired), fetchOrganizationsMap()])
      .then(([opps, orgs]) => {
        if (!active) return;
        setOpportunities(opps);
        setOrgsMap(orgs);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load opportunities right now. Please try again.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showExpired]);

  useEffect(() => {
    if (!isVerifiedUser || !firebaseUser) {
      setSavedIds(new Set());
      return;
    }
    const unsub = subscribeSavedOpportunityIds(firebaseUser.uid, setSavedIds);
    return () => unsub();
  }, [isVerifiedUser, firebaseUser]);

  const filteredOpportunities = useMemo(() => {
    const queryLower = searchTerm.trim().toLowerCase();

    return opportunities.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }

      if (viewMode === 'videos' && !getYouTubeEmbedUrl(item.videoUrl)) {
        return false;
      }

      if (!queryLower) return true;

      const haystack = [
        item.title,
        item.location,
        item.country,
        item.summary,
        item.eligibility,
        item.organizationName,
        resolveRemoteMode(item) === 'both'
          ? 'both hybrid remote on-site onsite'
          : resolveRemoteMode(item) === 'remote'
          ? 'remote'
          : 'on-site onsite',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(queryLower);
    });
  }, [opportunities, typeFilter, viewMode, searchTerm]);

  const handleToggleSave = async (opportunityId: string) => {
    if (!isVerifiedUser || !firebaseUser) {
      navigate(`/login?redirect=${encodeURIComponent('/')}`);
      return;
    }

    setSavingId(opportunityId);
    try {
      await toggleSavedOpportunity(firebaseUser.uid, opportunityId, savedIds.has(opportunityId));
    } finally {
      setSavingId(null);
    }
  };

  const filterOptions: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'education', label: 'Education' },
    { value: 'work', label: 'Work' },
    { value: 'internships', label: 'Internships' },
  ];

  const viewOptions: { value: HomeViewMode; label: string }[] = [
    { value: 'combined', label: 'Combined' },
    { value: 'videos', label: 'Videos' },
    { value: 'listings', label: 'Listings' },
  ];

  return (
    <div className="space-y-6">
      {/* Intro Banner */}
      <section className="bg-white border border-[#14402A]/15 rounded-2xl p-5 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
          <div className="lg:col-span-7 space-y-3">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight m-0">
              Find verified education, work, and internship opportunities
            </h1>
            <p className="text-base text-[#14402A]/85 max-w-2xl m-0 leading-relaxed">
              Every listing links directly to the official source and includes short video explainers where available. Applicants never pay to apply.
            </p>
          </div>
          <div className="lg:col-span-5">
            <OpportunityMediaImage
              slot="hero"
              loading="eager"
              className="aspect-[16/9] w-full rounded-xl border border-[#14402A]/10 shadow-xs"
            />
          </div>
        </div>
      </section>

      {/* Search & Controls Toolbar */}
      <section aria-label="Search and filter opportunities" className="space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <label htmlFor="opportunity-search" className="sr-only">
              Search by title, location, or keyword
            </label>
            <Search
              className="w-5 h-5 text-[#14402A]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="opportunity-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by title, location, or keyword..."
              className="w-full min-h-[44px] pl-11 pr-4 py-2 rounded-xl border border-[#14402A]/20 bg-white text-[#14402A] placeholder:text-[#14402A]/55"
            />
          </div>

          {/* View Switch */}
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center p-1 rounded-xl bg-white border border-[#14402A]/15 self-start"
          >
            {viewOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={viewMode === option.value}
                onClick={() => setViewMode(option.value)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                  viewMode === option.value
                    ? 'bg-[#2E7D4F] text-white'
                    : 'text-[#14402A]/80 hover:text-[#14402A] hover:bg-[#F4F9F5]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filters + Show Expired */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div role="group" aria-label="Filter by opportunity type" className="flex flex-wrap items-center gap-2">
            {filterOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={typeFilter === opt.value}
                onClick={() => setTypeFilter(opt.value)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold border whitespace-nowrap transition-colors ${
                  typeFilter === opt.value
                    ? 'bg-[#14402A] text-white border-[#14402A]'
                    : 'bg-white text-[#14402A] border-[#14402A]/20 hover:bg-[#F4F9F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="min-h-[44px] inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none px-1">
            <input
              type="checkbox"
              checked={showExpired}
              onChange={(e) => setShowExpired(e.target.checked)}
              className="w-5 h-5 accent-[#2E7D4F] rounded"
            />
            <span>Show expired</span>
          </label>
        </div>
      </section>

      {/* Results Status */}
      {!loading && !error && (
        <p className="text-sm text-[#14402A]/75 m-0 tabular-nums">
          Showing {filteredOpportunities.length}{' '}
          {filteredOpportunities.length === 1 ? 'opportunity' : 'opportunities'}, sorted by soonest deadline.
        </p>
      )}

      {/* Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#14402A]/75" role="status">
          Loading opportunities...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : filteredOpportunities.length === 0 ? (
        <div className="bg-white border border-[#14402A]/15 rounded-2xl p-8 text-center">
          <h2 className="text-xl font-bold mb-2">No matching opportunities found</h2>
          <p className="text-sm text-[#14402A]/80 max-w-md mx-auto mb-4">
            {opportunities.length === 0
              ? 'No active opportunities are published yet. Verified contributors can submit listings, or you can run the seed script to add sample listings.'
              : 'Try clearing your search terms, switching view modes, or checking "Show expired".'}
          </p>
          {(searchTerm || typeFilter !== 'all' || viewMode !== 'combined') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setTypeFilter('all');
                setViewMode('combined');
              }}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A]"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredOpportunities.map((opp) => {
            const isVerifiedOrg = Boolean(
              opp.organizationId && orgsMap[opp.organizationId]?.verified
            );
            return (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                viewMode={viewMode}
                isOrgVerified={isVerifiedOrg}
                isSaved={savedIds.has(opp.id)}
                savingBusy={savingId === opp.id}
                onToggleSave={handleToggleSave}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
