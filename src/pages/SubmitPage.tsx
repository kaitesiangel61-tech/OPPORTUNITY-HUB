import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { validateOpportunityOnServer } from '../lib/api';
import {
  createOpportunitySubmission,
  fetchOrganizationsMap,
  remoteModeToIsRemote,
} from '../lib/opportunities';
import { useRouter } from '../lib/router';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  isValidHttpsUrl,
  PATTERNS,
} from '../lib/validation';
import type {
  OpportunityType,
  Organization,
  RemoteParticipationMode,
} from '../types/models';

export const SubmitPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const { navigate } = useRouter();

  const [organizations, setOrganizations] = useState<Organization[]>([]);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<OpportunityType>('education');
  const [location, setLocation] = useState('');
  const [country, setCountry] = useState('');
  const [remoteMode, setRemoteMode] = useState<RemoteParticipationMode>('onsite');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [summary, setSummary] = useState('');
  const [officialLink, setOfficialLink] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [organizationName, setOrganizationName] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    fetchOrganizationsMap()
      .then((map) => setOrganizations(Object.values(map).sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {
        // Non-blocking: organization dropdown is optional
      });
  }, []);

  const feeWarnings = useMemo(
    () => detectFeeWarnings({ title, summary, eligibility }),
    [title, summary, eligibility]
  );

  const handleOrgSelect = (orgId: string) => {
    setSelectedOrgId(orgId);
    if (orgId) {
      const found = organizations.find((o) => o.id === orgId);
      if (found) {
        setOrganizationName(found.name);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firebaseUser) return;

    const cleanTitle = title.trim();
    const cleanLocation = location.trim();
    const cleanCountry = country.trim();
    const cleanEligibility = eligibility.trim();
    const cleanSummary = summary.trim();
    const cleanLink = officialLink.trim();
    const cleanVideo = videoUrl.trim();
    const cleanOrgName = organizationName.trim();

    if (cleanTitle.length < FIELD_LIMITS.OPP_TITLE_MIN || cleanTitle.length > FIELD_LIMITS.OPP_TITLE_MAX) {
      setError(
        `Title must be between ${FIELD_LIMITS.OPP_TITLE_MIN} and ${FIELD_LIMITS.OPP_TITLE_MAX} characters.`
      );
      return;
    }
    if (cleanLocation.length < FIELD_LIMITS.OPP_LOCATION_MIN || cleanLocation.length > FIELD_LIMITS.OPP_LOCATION_MAX) {
      setError(
        `Location must be between ${FIELD_LIMITS.OPP_LOCATION_MIN} and ${FIELD_LIMITS.OPP_LOCATION_MAX} characters.`
      );
      return;
    }
    if (cleanCountry.length < FIELD_LIMITS.OPP_COUNTRY_MIN || cleanCountry.length > FIELD_LIMITS.OPP_COUNTRY_MAX) {
      setError(
        `Country must be between ${FIELD_LIMITS.OPP_COUNTRY_MIN} and ${FIELD_LIMITS.OPP_COUNTRY_MAX} characters.`
      );
      return;
    }
    if (!deadlineDate) {
      setError('Please select an application deadline.');
      return;
    }
    const parsedDeadline = new Date(`${deadlineDate}T23:59:59`);
    if (Number.isNaN(parsedDeadline.getTime())) {
      setError('Please enter a valid deadline date.');
      return;
    }
    if (
      cleanEligibility.length < FIELD_LIMITS.OPP_ELIGIBILITY_MIN ||
      cleanEligibility.length > FIELD_LIMITS.OPP_ELIGIBILITY_MAX
    ) {
      setError(
        `Eligibility must be between ${FIELD_LIMITS.OPP_ELIGIBILITY_MIN} and ${FIELD_LIMITS.OPP_ELIGIBILITY_MAX} characters.`
      );
      return;
    }
    if (
      cleanSummary.length < FIELD_LIMITS.OPP_SUMMARY_MIN ||
      cleanSummary.length > FIELD_LIMITS.OPP_SUMMARY_MAX
    ) {
      setError(
        `Summary must be between ${FIELD_LIMITS.OPP_SUMMARY_MIN} and ${FIELD_LIMITS.OPP_SUMMARY_MAX} characters.`
      );
      return;
    }
    if (!isValidHttpsUrl(cleanLink)) {
      setError('Official link must start with https:// and be a valid URL.');
      return;
    }
    if (cleanVideo && (!PATTERNS.YOUTUBE_URL.test(cleanVideo) || cleanVideo.length > FIELD_LIMITS.OPP_VIDEO_MAX)) {
      setError('Video URL must be a valid https://youtube.com or https://youtu.be link.');
      return;
    }
    if (cleanOrgName.length > FIELD_LIMITS.OPP_ORG_NAME_MAX) {
      setError(`Organization name must be ${FIELD_LIMITS.OPP_ORG_NAME_MAX} characters or fewer.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: cleanTitle,
        type,
        location: cleanLocation,
        country: cleanCountry,
        isRemote: remoteModeToIsRemote(remoteMode),
        remoteMode,
        deadlineDate,
        eligibility: cleanEligibility,
        summary: cleanSummary,
        officialLink: cleanLink,
        videoUrl: cleanVideo,
        organizationName: cleanOrgName,
        organizationId: selectedOrgId || null,
      };

      const serverCheck = await validateOpportunityOnServer(firebaseUser, payload);
      if (!serverCheck.ok) {
        setError(serverCheck.error || 'Submission failed server validation.');
        return;
      }

      const newId = await createOpportunitySubmission(firebaseUser.uid, payload);
      setSubmittedId(newId);
    } catch {
      setError('Your submission could not be saved. Please review your fields and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <section
        aria-labelledby="submitted-heading"
        className="max-w-2xl mx-auto bg-white border border-[#14402A]/15 rounded-2xl p-6 sm:p-8 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#2E7D4F] shrink-0" aria-hidden="true" />
          <h1 id="submitted-heading" className="text-2xl font-bold">
            Submission received
          </h1>
        </div>
        <p className="text-sm text-[#14402A]/85 m-0">
          Your opportunity has been saved with status <strong>pending</strong>. A moderator will review it before it appears publicly.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/my-submissions')}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A]"
          >
            View My Submissions
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmittedId(null);
              setTitle('');
              setLocation('');
              setCountry('');
              setRemoteMode('onsite');
              setDeadlineDate('');
              setEligibility('');
              setSummary('');
              setOfficialLink('');
              setVideoUrl('');
              setSelectedOrgId('');
              setOrganizationName('');
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#14402A]/25 text-[#14402A] font-semibold hover:bg-[#F4F9F5]"
          >
            Submit another
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="submit-heading"
      className="max-w-2xl mx-auto bg-white border border-[#14402A]/15 rounded-2xl p-6 sm:p-8 shadow-sm"
    >
      <h1 id="submit-heading" className="text-2xl sm:text-3xl font-bold mb-2">
        Submit an opportunity
      </h1>
      <p className="text-sm text-[#14402A]/80 mb-6">
        Share an existing scholarship, admission, job, or internship from an official source. If an opportunity includes any fee, state it clearly for moderator verification.
      </p>

      {feeWarnings.length > 0 && (
        <div
          role="alert"
          className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-400 text-sm text-amber-950 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Fee warning detected:</strong> Your text mentions{' '}
            <span className="font-semibold">{feeWarnings.join(', ')}</span>. Verified users may submit fee details when accurately disclosed from the official source; moderators will review this before publishing.
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="opp-title" className="block text-sm font-semibold mb-1.5">
            Opportunity title *
          </label>
          <input
            id="opp-title"
            type="text"
            required
            maxLength={FIELD_LIMITS.OPP_TITLE_MAX}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Chevening Scholarships for Master's Study"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="opp-type" className="block text-sm font-semibold mb-1.5">
              Type *
            </label>
            <select
              id="opp-type"
              value={type}
              onChange={(e) => setType(e.target.value as OpportunityType)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
            >
              <option value="education">Education</option>
              <option value="work">Work</option>
              <option value="internships">Internships</option>
            </select>
          </div>

          <div>
            <label htmlFor="opp-deadline" className="block text-sm font-semibold mb-1.5">
              Deadline *
            </label>
            <input
              id="opp-deadline"
              type="date"
              required
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="opp-location" className="block text-sm font-semibold mb-1.5">
              Location (city or region) *
            </label>
            <input
              id="opp-location"
              type="text"
              required
              maxLength={FIELD_LIMITS.OPP_LOCATION_MAX}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Kampala or Global"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
            />
          </div>

          <div>
            <label htmlFor="opp-country" className="block text-sm font-semibold mb-1.5">
              Country *
            </label>
            <input
              id="opp-country"
              type="text"
              required
              maxLength={FIELD_LIMITS.OPP_COUNTRY_MAX}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g., Uganda or Global"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
            />
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Remote participation *</legend>
          <div
            role="group"
            aria-label="Remote participation"
            className="grid grid-cols-3 gap-2 p-1 rounded-xl border border-[#14402A]/20 bg-[#F4F9F5]"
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
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#2E7D4F] text-white shadow-xs'
                      : 'bg-transparent text-[#14402A]/85 hover:bg-white/70'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {organizations.length > 0 && (
          <div>
            <label htmlFor="opp-org-select" className="block text-sm font-semibold mb-1.5">
              Listed organization (optional)
            </label>
            <select
              id="opp-org-select"
              value={selectedOrgId}
              onChange={(e) => handleOrgSelect(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
            >
              <option value="">-- Select a listed organization or type below --</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} {org.verified ? '(Verified)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="opp-org-name" className="block text-sm font-semibold mb-1.5">
            Organization name (optional)
          </label>
          <input
            id="opp-org-name"
            type="text"
            maxLength={FIELD_LIMITS.OPP_ORG_NAME_MAX}
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="e.g., Makerere University"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="opp-summary" className="block text-sm font-semibold">
              Summary *
            </label>
            <span className="text-xs text-[#14402A]/75 tabular-nums">
              {summary.length} / {FIELD_LIMITS.OPP_SUMMARY_MAX}
            </span>
          </div>
          <textarea
            id="opp-summary"
            required
            rows={3}
            maxLength={FIELD_LIMITS.OPP_SUMMARY_MAX}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Summarize what the opportunity offers in 400 characters or fewer."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#14402A]/25 bg-white"
          />
        </div>

        <div>
          <label htmlFor="opp-eligibility" className="block text-sm font-semibold mb-1.5">
            Eligibility requirements *
          </label>
          <textarea
            id="opp-eligibility"
            required
            rows={4}
            maxLength={FIELD_LIMITS.OPP_ELIGIBILITY_MAX}
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value)}
            placeholder="Who can apply, required background, and key criteria."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#14402A]/25 bg-white"
          />
        </div>

        <div>
          <label htmlFor="opp-link" className="block text-sm font-semibold mb-1.5">
            Official link (must start with https://) *
          </label>
          <input
            id="opp-link"
            type="url"
            required
            maxLength={FIELD_LIMITS.OPP_LINK_MAX}
            value={officialLink}
            onChange={(e) => setOfficialLink(e.target.value)}
            placeholder="https://..."
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
          />
        </div>

        <div>
          <label htmlFor="opp-video" className="block text-sm font-semibold mb-1.5">
            YouTube explainer URL (optional)
          </label>
          <input
            id="opp-video"
            type="url"
            maxLength={FIELD_LIMITS.OPP_VIDEO_MAX}
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#14402A]/25 bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors disabled:opacity-60"
        >
          {submitting ? 'Submitting...' : 'Submit for review'}
        </button>
      </form>
    </section>
  );
};
