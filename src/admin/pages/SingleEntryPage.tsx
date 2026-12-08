import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  extractOpportunityWithSearch,
  type ExtractedGroundingSource,
} from '../../lib/api';
import { remoteModeToIsRemote } from '../../lib/opportunities';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  hasVerifiedSourceFields,
  isValidIsoCalendarDate,
} from '../../lib/validation';
import type {
  OpportunityType,
  Organization,
  RemoteParticipationMode,
} from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  createSingleOpportunityAsStaff,
  fetchAdminOrganizations,
  type NewOrgInlineInput,
} from '../lib/adminOpportunities';
import { useAdminRouter } from '../lib/adminRouter';

type OrgMode = 'existing' | 'new_directory' | 'custom_name';

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const SingleEntryPage: React.FC = () => {
  const { firebaseUser, profile, isAdmin } = useAdminAuth();
  const { navigate } = useAdminRouter();

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [orgsLoading, setOrgsLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [orgMode, setOrgMode] = useState<OrgMode>('existing');
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [customOrgName, setCustomOrgName] = useState('');

  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgWebsite, setNewOrgWebsite] = useState('');
  const [newOrgCountry, setNewOrgCountry] = useState('');
  const [newOrgEmail, setNewOrgEmail] = useState('');
  const [newOrgVerified, setNewOrgVerified] = useState(false);

  const [type, setType] = useState<OpportunityType>('education');
  const [location, setLocation] = useState('');
  const [country, setCountry] = useState('');
  const [remoteMode, setRemoteMode] = useState<RemoteParticipationMode>('onsite');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [summary, setSummary] = useState('');
  const [officialLink, setOfficialLink] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [dateChecked, setDateChecked] = useState(() => getTodayIso());

  const [acknowledgeWarnings, setAcknowledgeWarnings] = useState(false);
  const [busyMode, setBusyMode] = useState<'draft' | 'publish' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [aiQuery, setAiQuery] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [extractedSources, setExtractedSources] = useState<ExtractedGroundingSource[]>([]);
  const [missingAfterExtract, setMissingAfterExtract] = useState<string[]>([]);
  const [previousSnapshot, setPreviousSnapshot] = useState<{
    title: string;
    orgMode: OrgMode;
    selectedOrgId: string;
    customOrgName: string;
    type: OpportunityType;
    location: string;
    country: string;
    remoteMode: RemoteParticipationMode;
    deadlineDate: string;
    eligibility: string;
    summary: string;
    officialLink: string;
    videoUrl: string;
    sourceName: string;
    sourceUrl: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setOrgsLoading(true);
    fetchAdminOrganizations()
      .then((list) => {
        if (!active) return;
        setOrganizations(list);
        setOrgsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setOrgsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const feeWarnings = useMemo(
    () => detectFeeWarnings({ title, summary, eligibility }),
    [title, summary, eligibility]
  );

  const isDeadlinePast = useMemo(() => {
    if (!isValidIsoCalendarDate(deadlineDate)) return false;
    return deadlineDate < getTodayIso();
  }, [deadlineDate]);

  useEffect(() => {
    if (!isDeadlinePast) {
      setAcknowledgeWarnings(false);
    }
  }, [isDeadlinePast]);

  const selectedOrg = useMemo(
    () => organizations.find((o) => o.id === selectedOrgId) ?? null,
    [organizations, selectedOrgId]
  );

  const resetForm = () => {
    setTitle('');
    setOrgMode('existing');
    setSelectedOrgId('');
    setCustomOrgName('');
    setNewOrgName('');
    setNewOrgWebsite('');
    setNewOrgCountry('');
    setNewOrgEmail('');
    setNewOrgVerified(false);
    setType('education');
    setLocation('');
    setCountry('');
    setRemoteMode('onsite');
    setDeadlineDate('');
    setEligibility('');
    setSummary('');
    setOfficialLink('');
    setVideoUrl('');
    setSourceName('');
    setSourceUrl('');
    setDateChecked(getTodayIso());
    setAcknowledgeWarnings(false);
    setAiQuery('');
    setExtractError(null);
    setExtractStatus(null);
    setExtractedSources([]);
    setMissingAfterExtract([]);
    setPreviousSnapshot(null);
  };

  const handleUndoExtract = () => {
    if (!previousSnapshot) return;
    setTitle(previousSnapshot.title);
    setOrgMode(previousSnapshot.orgMode);
    setSelectedOrgId(previousSnapshot.selectedOrgId);
    setCustomOrgName(previousSnapshot.customOrgName);
    setType(previousSnapshot.type);
    setLocation(previousSnapshot.location);
    setCountry(previousSnapshot.country);
    setRemoteMode(previousSnapshot.remoteMode);
    setDeadlineDate(previousSnapshot.deadlineDate);
    setEligibility(previousSnapshot.eligibility);
    setSummary(previousSnapshot.summary);
    setOfficialLink(previousSnapshot.officialLink);
    setVideoUrl(previousSnapshot.videoUrl);
    setSourceName(previousSnapshot.sourceName);
    setSourceUrl(previousSnapshot.sourceUrl);
    setPreviousSnapshot(null);
    setExtractStatus(null);
    setExtractedSources([]);
    setMissingAfterExtract([]);
    setExtractError(null);
  };

  const handleAiExtract = async () => {
    if (!firebaseUser) return;
    const cleanQuery = aiQuery.trim();
    setExtractError(null);
    setExtractStatus(null);
    setMissingAfterExtract([]);
    setError(null);
    setSuccessMessage(null);

    if (cleanQuery.length < 3) {
      setExtractError('Enter an opportunity name or paste an official https:// link to search.');
      return;
    }

    const snapshotBefore = {
      title,
      orgMode,
      selectedOrgId,
      customOrgName,
      type,
      location,
      country,
      remoteMode,
      deadlineDate,
      eligibility,
      summary,
      officialLink,
      videoUrl,
      sourceName,
      sourceUrl,
    };

    setExtracting(true);
    try {
      const res = await extractOpportunityWithSearch(firebaseUser, cleanQuery);
      if (!res.ok || !res.data) {
        setExtractError(res.error || 'Could not extract opportunity details.');
        return;
      }

      const d = res.data;
      if (!d.found) {
        setExtractedSources(d.sources);
        setExtractError(
          'No matching official opportunity was found for that search. Try a more specific title or paste the official https:// URL.'
        );
        return;
      }

      setPreviousSnapshot(snapshotBefore);

      if (d.title) setTitle(d.title);
      if (d.type) setType(d.type);
      if (d.location) setLocation(d.location);
      if (d.country) setCountry(d.country);
      if (d.remoteMode) setRemoteMode(d.remoteMode);
      if (d.deadlineDate) setDeadlineDate(d.deadlineDate);
      if (d.summary) setSummary(d.summary);
      if (d.eligibility) setEligibility(d.eligibility);
      if (d.officialLink) setOfficialLink(d.officialLink);
      if (d.videoUrl) setVideoUrl(d.videoUrl);

      if (d.organizationName) {
        const matchedOrg = organizations.find(
          (org) => org.name.trim().toLowerCase() === d.organizationName.trim().toLowerCase()
        );
        if (matchedOrg) {
          setOrgMode('existing');
          setSelectedOrgId(matchedOrg.id);
        } else {
          setOrgMode('custom_name');
          setSelectedOrgId('');
          setCustomOrgName(d.organizationName);
        }
      }

      if (!sourceUrl && d.officialLink) {
        setSourceUrl(d.officialLink);
      }
      if (!sourceName) {
        if (d.organizationName) {
          setSourceName(d.organizationName.slice(0, FIELD_LIMITS.SOURCE_NAME_MAX));
        } else if (d.sources[0]?.title) {
          setSourceName(d.sources[0].title.slice(0, FIELD_LIMITS.SOURCE_NAME_MAX));
        }
      }

      const missing: string[] = [];
      if (!(d.title || title).trim()) missing.push('Title');
      if (!(d.deadlineDate || deadlineDate).trim()) missing.push('Deadline');
      if (!(d.location || location).trim()) missing.push('Location');
      if (!(d.country || country).trim()) missing.push('Country');
      if (!(d.summary || summary).trim()) missing.push('Summary');
      if (!(d.eligibility || eligibility).trim()) missing.push('Eligibility');
      if (!(d.officialLink || officialLink).trim()) missing.push('Official link');
      setMissingAfterExtract(missing);

      setExtractedSources(d.sources);
      setExtractStatus(
        d.note ||
          'Form fields pre-filled from search results. Verify every field and the source before publishing.'
      );
    } catch {
      setExtractError('Search extraction failed. Please try again or fill in the form manually.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (mode: 'draft' | 'publish') => {
    if (!firebaseUser) return;
    setError(null);
    setSuccessMessage(null);

    if (mode === 'publish' && isDeadlinePast && !acknowledgeWarnings) {
      setError(
        'Please confirm the past-deadline warning below before publishing immediately.'
      );
      return;
    }

    let organizationId: string | null = null;
    let organizationName = '';
    let newOrganization: NewOrgInlineInput | null = null;

    if (orgMode === 'existing') {
      organizationId = selectedOrg ? selectedOrg.id : null;
      organizationName = selectedOrg ? selectedOrg.name : '';
    } else if (orgMode === 'custom_name') {
      organizationName = customOrgName.trim();
    } else if (orgMode === 'new_directory') {
      newOrganization = {
        name: newOrgName,
        website: newOrgWebsite,
        country: newOrgCountry,
        contactEmail: newOrgEmail,
        verified: newOrgVerified,
      };
      organizationName = newOrgName.trim();
    }

    const source = {
      name: sourceName.trim(),
      url: sourceUrl.trim(),
      dateChecked: dateChecked.trim(),
    };

    if (mode === 'publish' && !hasVerifiedSourceFields(source)) {
      setError(
        'Publishing immediately requires Source name (at least 2 characters) and Date checked.'
      );
      return;
    }

    setBusyMode(mode);
    try {
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      const result = await createSingleOpportunityAsStaff({
        input: {
          title,
          organizationId,
          organizationName,
          type,
          location,
          country,
          isRemote: remoteModeToIsRemote(remoteMode),
          remoteMode,
          deadlineDate,
          eligibility,
          summary,
          officialLink,
          videoUrl,
          source,
        },
        mode,
        staffUid: firebaseUser.uid,
        staffName,
        isAdmin,
        newOrganization,
      });

      if (result.createdOrganizationId) {
        const refreshed = await fetchAdminOrganizations();
        setOrganizations(refreshed);
      }

      const savedTitle = title.trim();
      resetForm();
      setSuccessMessage(
        mode === 'publish'
          ? `"${savedTitle}" has been published and recorded in the audit log.`
          : `"${savedTitle}" has been saved as a pending draft for review.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save this opportunity.');
    } finally {
      setBusyMode(null);
    }
  };

  const summaryCount = summary.length;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Add opportunity</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Create a single opportunity manually as a pending draft or publish immediately after checking the source.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/review')}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] self-start sm:self-auto whitespace-nowrap"
        >
          Go to review queue
        </button>
      </div>

      {/* Single-Search AI Autofill */}
      <section
        aria-labelledby="admin-ai-extract-heading"
        className="p-4 sm:p-5 rounded-xl bg-[#EFE6D8] border border-[#2E7D4F]/30 space-y-3"
      >
        <div className="flex items-start gap-2.5">
          <Sparkles className="w-5 h-5 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 id="admin-ai-extract-heading" className="text-sm font-bold text-[#3B2818] m-0">
              Auto-fill with a single search
            </h2>
            <p className="text-xs text-[#5C4028] m-0 mt-0.5">
              Enter an opportunity name or paste an official link to pre-fill fields automatically. Staff must still verify the official source before publishing.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <label htmlFor="admin-ai-search-query" className="sr-only">
              Search opportunity name or official URL to auto-fill
            </label>
            <input
              id="admin-ai-search-query"
              type="text"
              maxLength={500}
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!extracting) void handleAiExtract();
                }
              }}
              placeholder="e.g., Chevening Scholarships or https://www.chevening.org/..."
              className="w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            />
            {aiQuery && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => {
                  setAiQuery('');
                  setExtractError(null);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md inline-flex items-center justify-center text-[#5C4028]/70 hover:text-[#3B2818] hover:bg-[#EFE6D8]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={extracting}
            onClick={() => void handleAiExtract()}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {extracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Searching...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Search &amp; Extract</span>
              </>
            )}
          </button>
        </div>

        {extractError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-300 text-xs text-red-900 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{extractError}</span>
          </div>
        )}

        {extractStatus && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#FFFDF9] border border-[#2E7D4F]/35 text-xs text-[#3B2818] space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{extractStatus}</span>
              </div>
              {previousSnapshot && (
                <button
                  type="button"
                  onClick={handleUndoExtract}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#5C4028]/25 text-[#3B2818] font-semibold hover:bg-[#EFE6D8] whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>
              )}
            </div>
            {missingAfterExtract.length > 0 && (
              <div className="p-2 rounded-md bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Still needed:</strong> {missingAfterExtract.join(', ')} — verify against the official site before saving or publishing.
                </span>
              </div>
            )}
            {extractedSources.length > 0 && (
              <div className="pt-1.5 border-t border-[#5C4028]/12">
                <p className="font-semibold text-[#5C4028] m-0 mb-1">
                  Search sources to verify:
                </p>
                <ul className="m-0 pl-4 space-y-1">
                  {extractedSources.map((src) => (
                    <li key={src.url}>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#2E7D4F] hover:text-[#14402A] hover:underline break-all"
                      >
                        <span>{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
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

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Live Fee & Deadline Warnings */}
      {feeWarnings.length > 0 && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-50 border border-amber-400 text-sm text-amber-950 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold m-0 mb-0.5">Fee mention detected</p>
            <p className="m-0">
              Text mentions: <strong>{feeWarnings.join(', ')}</strong>. Fee disclosures are permitted when stated by verified users or staff—confirm that any fee is clearly explained on the official source.
            </p>
          </div>
        </div>
      )}

      {isDeadlinePast && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-50 border border-amber-400 text-sm text-amber-950 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold m-0 mb-0.5">Deadline is in the past</p>
            <p className="m-0">
              The selected deadline (<strong>{deadlineDate}</strong>) has already passed. Double-check the official source before saving or publishing.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit('draft');
        }}
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-5 sm:p-7 space-y-6"
        noValidate
      >
        {/* Title & Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="single-title" className="block text-sm font-semibold mb-1.5">
              Title <span className="text-red-700">*</span>
            </label>
            <input
              id="single-title"
              type="text"
              required
              maxLength={FIELD_LIMITS.OPP_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Official program or role title"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>

          <div>
            <label htmlFor="single-type" className="block text-sm font-semibold mb-1.5">
              Type <span className="text-red-700">*</span>
            </label>
            <select
              id="single-type"
              value={type}
              onChange={(e) => setType(e.target.value as OpportunityType)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            >
              <option value="education">Education</option>
              <option value="work">Work</option>
              <option value="internships">Internships</option>
            </select>
          </div>
        </div>

        {/* Organization selection */}
        <fieldset className="space-y-3 pt-2 border-t border-[#5C4028]/12">
          <legend className="text-sm font-semibold text-[#3B2818] px-0">Organization</legend>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOrgMode('existing')}
              aria-pressed={orgMode === 'existing'}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                orgMode === 'existing'
                  ? 'bg-[#14402A] text-white border-[#14402A]'
                  : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
              }`}
            >
              Choose from list
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setOrgMode('new_directory')}
                aria-pressed={orgMode === 'new_directory'}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                  orgMode === 'new_directory'
                    ? 'bg-[#14402A] text-white border-[#14402A]'
                    : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
                }`}
              >
                Add new organization
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOrgMode('custom_name')}
                aria-pressed={orgMode === 'custom_name'}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                  orgMode === 'custom_name'
                    ? 'bg-[#14402A] text-white border-[#14402A]'
                    : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
                }`}
              >
                Enter organization name
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setOrgMode('custom_name')}
                aria-pressed={orgMode === 'custom_name'}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                  orgMode === 'custom_name'
                    ? 'bg-[#14402A] text-white border-[#14402A]'
                    : 'bg-[#FFFDF9] text-[#3B2818] border-[#5C4028]/22 hover:bg-[#EFE6D8]'
                }`}
              >
                Unlisted name only
              </button>
            )}
          </div>

          {orgMode === 'existing' && (
            <div>
              <label htmlFor="single-org-select" className="sr-only">
                Select organization
              </label>
              <select
                id="single-org-select"
                disabled={orgsLoading}
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
              >
                <option value="">
                  {orgsLoading ? 'Loading organizations...' : '— None / Select organization —'}
                </option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                    {org.verified ? ' (Verified)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {orgMode === 'custom_name' && (
            <div className="space-y-2">
              <label htmlFor="single-org-custom" className="sr-only">
                Organization name
              </label>
              <input
                id="single-org-custom"
                type="text"
                maxLength={FIELD_LIMITS.OPP_ORG_NAME_MAX}
                value={customOrgName}
                onChange={(e) => setCustomOrgName(e.target.value)}
                placeholder="Issuing organization name"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
              />
              {!isAdmin && (
                <p className="text-xs text-[#5C4028] flex items-center gap-1.5 m-0">
                  <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Only administrators can add verified records to the Organizations directory.
                  </span>
                </p>
              )}
            </div>
          )}

          {orgMode === 'new_directory' && isAdmin && (
            <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/15 space-y-3">
              <p className="text-xs font-semibold text-[#3B2818] m-0">
                New directory organization (created and linked on save)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-org-name" className="block text-xs font-semibold mb-1">
                    Organization name <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="new-org-name"
                    type="text"
                    maxLength={FIELD_LIMITS.ORG_NAME_MAX}
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-org-website" className="block text-xs font-semibold mb-1">
                    Website (https://) <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="new-org-website"
                    type="url"
                    maxLength={FIELD_LIMITS.ORG_WEBSITE_MAX}
                    value={newOrgWebsite}
                    onChange={(e) => setNewOrgWebsite(e.target.value)}
                    placeholder="https://example.org"
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-org-country" className="block text-xs font-semibold mb-1">
                    Country
                  </label>
                  <input
                    id="new-org-country"
                    type="text"
                    maxLength={FIELD_LIMITS.ORG_COUNTRY_MAX}
                    value={newOrgCountry}
                    onChange={(e) => setNewOrgCountry(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-org-email" className="block text-xs font-semibold mb-1">
                    Staff-only contact email
                  </label>
                  <input
                    id="new-org-email"
                    type="email"
                    maxLength={FIELD_LIMITS.ORG_CONTACT_EMAIL_MAX}
                    value={newOrgEmail}
                    onChange={(e) => setNewOrgEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newOrgVerified}
                  onChange={(e) => setNewOrgVerified(e.target.checked)}
                  className="w-4 h-4 accent-[#2E7D4F]"
                />
                <span>Mark organization as verified</span>
              </label>
            </div>
          )}
        </fieldset>

        {/* Location, Country, Remote, Deadline */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#5C4028]/12">
          <div>
            <label htmlFor="single-location" className="block text-sm font-semibold mb-1.5">
              Location <span className="text-red-700">*</span>
            </label>
            <input
              id="single-location"
              type="text"
              required
              maxLength={FIELD_LIMITS.OPP_LOCATION_MAX}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City or Global"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>

          <div>
            <label htmlFor="single-country" className="block text-sm font-semibold mb-1.5">
              Country <span className="text-red-700">*</span>
            </label>
            <input
              id="single-country"
              type="text"
              required
              maxLength={FIELD_LIMITS.OPP_COUNTRY_MAX}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Country or Global"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>

          <div className="lg:col-span-2">
            <span className="block text-sm font-semibold mb-1.5">
              Remote participation <span className="text-red-700">*</span>
            </span>
            <div
              role="group"
              aria-label="Remote participation"
              className="grid grid-cols-3 gap-1.5 p-1 rounded-lg border border-[#5C4028]/20 bg-[#EFE6D8]"
            >
              {(
                [
                  { value: 'onsite', label: 'On-site' },
                  { value: 'remote', label: 'Remote' },
                  { value: 'both', label: 'Both' },
                ] as const
              ).map((opt) => {
                const active = remoteMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRemoteMode(opt.value)}
                    className={`min-h-[34px] px-2 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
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

          <div className="lg:col-span-2">
            <label htmlFor="single-deadline" className="block text-sm font-semibold mb-1.5">
              Deadline <span className="text-red-700">*</span>
            </label>
            <input
              id="single-deadline"
              type="date"
              required
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818] tabular-nums"
            />
          </div>
        </div>

        {/* Summary & Eligibility */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="single-summary" className="block text-sm font-semibold">
                Summary (max {FIELD_LIMITS.OPP_SUMMARY_MAX} characters){' '}
                <span className="text-red-700">*</span>
              </label>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  summaryCount > FIELD_LIMITS.OPP_SUMMARY_MAX
                    ? 'text-red-800'
                    : 'text-[#5C4028]'
                }`}
              >
                {summaryCount} / {FIELD_LIMITS.OPP_SUMMARY_MAX}
              </span>
            </div>
            <textarea
              id="single-summary"
              required
              rows={3}
              maxLength={FIELD_LIMITS.OPP_SUMMARY_MAX}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Concise description of the opportunity and who should apply."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>

          <div>
            <label htmlFor="single-eligibility" className="block text-sm font-semibold mb-1.5">
              Eligibility <span className="text-red-700">*</span>
            </label>
            <textarea
              id="single-eligibility"
              required
              rows={3}
              maxLength={FIELD_LIMITS.OPP_ELIGIBILITY_MAX}
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="Required qualifications, residency, or experience."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>
        </div>

        {/* Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="single-official-link" className="block text-sm font-semibold mb-1.5">
              Official link (https://) <span className="text-red-700">*</span>
            </label>
            <input
              id="single-official-link"
              type="url"
              required
              maxLength={FIELD_LIMITS.OPP_LINK_MAX}
              value={officialLink}
              onChange={(e) => setOfficialLink(e.target.value)}
              placeholder="https://official-site.example/opportunity"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>

          <div>
            <label htmlFor="single-video-url" className="block text-sm font-semibold mb-1.5">
              Video URL (optional, YouTube)
            </label>
            <input
              id="single-video-url"
              type="url"
              maxLength={FIELD_LIMITS.OPP_VIDEO_MAX}
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>
        </div>

        {/* Source verification */}
        <fieldset className="pt-3 border-t border-[#5C4028]/12 space-y-3">
          <legend className="text-sm font-bold text-[#3B2818]">
            Source verification (required for Publish now)
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="single-source-name" className="block text-sm font-semibold mb-1.5">
                Source name
              </label>
              <input
                id="single-source-name"
                type="text"
                maxLength={FIELD_LIMITS.SOURCE_NAME_MAX}
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="Official portal or bulletin"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="single-source-url" className="block text-sm font-semibold mb-1.5">
                Source URL (https://)
              </label>
              <input
                id="single-source-url"
                type="url"
                maxLength={FIELD_LIMITS.SOURCE_URL_MAX}
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="single-date-checked" className="block text-sm font-semibold mb-1.5">
                Date checked
              </label>
              <input
                id="single-date-checked"
                type="date"
                value={dateChecked}
                onChange={(e) => setDateChecked(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818] tabular-nums"
              />
            </div>
          </div>
        </fieldset>

        {isDeadlinePast && (
          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={acknowledgeWarnings}
              onChange={(e) => setAcknowledgeWarnings(e.target.checked)}
              className="w-5 h-5 accent-[#2E7D4F] mt-0.5 shrink-0"
            />
            <span>
              I confirm this past deadline is intentional and verified against the official source.
            </span>
          </label>
        )}

        {/* Action Buttons */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busyMode !== null}
            className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] disabled:opacity-60 whitespace-nowrap"
          >
            {busyMode === 'draft' ? 'Saving draft...' : 'Save as draft'}
          </button>

          <button
            type="button"
            disabled={busyMode !== null}
            onClick={() => void handleSubmit('publish')}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60 whitespace-nowrap"
          >
            {busyMode === 'publish' ? 'Publishing...' : 'Publish now'}
          </button>
        </div>
      </form>
    </div>
  );
};
