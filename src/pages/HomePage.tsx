import React, { useEffect, useMemo, useState } from 'react';
import { Search, AlertCircle, X } from 'lucide-react';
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
import type {
  Opportunity,
  OpportunityType,
  Organization,
  RemoteParticipationMode,
} from '../types/models';

type TypeFilter = 'all' | OpportunityType;
type RemoteFilter = 'all' | RemoteParticipationMode;
type SortOption = 'soonest' | 'latest' | 'title';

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
  const [remoteFilter, setRemoteFilter] = useState<RemoteFilter>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('soonest');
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

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const opp of opportunities) {
      const clean = opp.country?.trim();
      if (clean) set.add(clean);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [opportunities]);

  const filteredOpportunities = useMemo(() => {
    const tokens = searchTerm
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const matched = opportunities.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }

      const itemRemote = resolveRemoteMode(item);
      if (remoteFilter !== 'all' && itemRemote !== remoteFilter) {
        return false;
      }

      if (countryFilter !== 'all' && item.country?.trim() !== countryFilter) {
        return false;
      }

      if (viewMode === 'videos' && !getYouTubeEmbedUrl(item.videoUrl)) {
        return false;
      }

      if (tokens.length === 0) return true;

      const haystack = [
        item.title,
        item.type,
        item.location,
        item.country,
        item.summary,
        item.eligibility,
        item.organizationName,
        itemRemote === 'both'
          ? 'both hybrid remote on-site onsite'
          : itemRemote === 'remote'
          ? 'remote online'
          : 'on-site onsite in-person',
      ]
        .join(' ')
        .toLowerCase();

      return tokens.every((token) => haystack.includes(token));
    });

    if (sortBy === 'latest') {
      return [...matched].sort(
        (a, b) => (b.deadline?.toMillis() ?? 0) - (a.deadline?.toMillis() ?? 0)
      );
    }
    if (sortBy === 'title') {
      return [...matched].sort((a, b) => a.title.localeCompare(b.title));
    }
    return matched;
  }, [opportunities, typeFilter, remoteFilter, countryFilter, viewMode, searchTerm, sortBy]);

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
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
          <div className="lg:col-span-7 space-y-3">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight m-0 text-[#3B2818]">
              Find verified education, work, and internship opportunities
            </h1>
            <p className="text-base text-[#5C4028] max-w-2xl m-0 leading-relaxed">
              Every listing links directly to the official source and includes short video explainers where available. Applicants never pay to apply.
            </p>
          </div>
          <div className="lg:col-span-5">
            <OpportunityMediaImage
              slot="hero"
              loading="eager"
              className="aspect-[16/9] w-full rounded-xl border border-[#5C4028]/15 shadow-xs"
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
              className="w-5 h-5 text-[#6E5038] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="opportunity-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by title, country, remote, or keywords..."
              className="w-full min-h-[44px] pl-11 pr-10 py-2 rounded-xl border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] placeholder:text-[#6E5038]/75"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear directory search"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md inline-flex items-center justify-center text-[#5C4028]/75 hover:text-[#3B2818] hover:bg-[#EFE6D8]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* View Switch */}
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center p-1 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/18 self-start"
          >
            {viewOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={viewMode === option.value}
                onClick={() => setViewMode(option.value)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                  viewMode === option.value
                    ? 'bg-[#2E7D4F] text-white shadow-xs'
                    : 'text-[#3B2818]/85 hover:text-[#14402A] hover:bg-[#FFFDF9]/75'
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
                    : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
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

        {/* Remote Mode, Country & Sort Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Filter by remote participation" className="inline-flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'all', label: 'Any format' },
                { value: 'onsite', label: 'On-site' },
                { value: 'remote', label: 'Remote' },
                { value: 'both', label: 'Both' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={remoteFilter === opt.value}
                onClick={() => setRemoteFilter(opt.value)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                  remoteFilter === opt.value
                    ? 'bg-[#7A5230] text-[#FAF5EE] border-[#7A5230]'
                    : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {availableCountries.length > 0 && (
            <div>
              <label htmlFor="country-filter" className="sr-only">
                Filter by country
              </label>
              <select
                id="country-filter"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-xs sm:text-sm font-medium text-[#3B2818]"
              >
                <option value="all">All countries</option>
                {availableCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="sort-opportunities" className="sr-only">
              Sort opportunities
            </label>
            <select
              id="sort-opportunities"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-xs sm:text-sm font-medium text-[#3B2818]"
            >
              <option value="soonest">Sort: Soonest deadline</option>
              <option value="latest">Sort: Latest deadline</option>
              <option value="title">Sort: Title (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Results Status */}
      {!loading && !error && (
        <p className="text-sm text-[#5C4028] m-0 tabular-nums">
          Showing {filteredOpportunities.length}{' '}
          {filteredOpportunities.length === 1 ? 'opportunity' : 'opportunities'},{' '}
          {sortBy === 'soonest'
            ? 'sorted by soonest deadline.'
            : sortBy === 'latest'
            ? 'sorted by latest deadline.'
            : 'sorted alphabetically by title.'}
        </p>
      )}

      {/* Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#5C4028]" role="status">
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
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-8 text-center">
          <h2 className="text-xl font-bold mb-2 text-[#3B2818]">No matching opportunities found</h2>
          <p className="text-sm text-[#5C4028] max-w-md mx-auto mb-4">
            {opportunities.length === 0
              ? 'No active opportunities are published yet. Verified contributors can submit listings, or an administrator can load presentation sample records from the Admin Console Dashboard.'
              : 'Try clearing your search terms, adjusting filters, switching view modes, or checking "Show expired".'}
          </p>
          {(searchTerm ||
            typeFilter !== 'all' ||
            remoteFilter !== 'all' ||
            countryFilter !== 'all' ||
            sortBy !== 'soonest' ||
            viewMode !== 'combined') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setTypeFilter('all');
                setRemoteFilter('all');
                setCountryFilter('all');
                setSortBy('soonest');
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
