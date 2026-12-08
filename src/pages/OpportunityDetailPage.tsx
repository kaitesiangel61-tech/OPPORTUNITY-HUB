import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, CheckCircle2, ExternalLink, AlertCircle } from 'lucide-react';
import { OpportunityMediaImage } from '../components/OpportunityMediaImage';
import { useAuth } from '../context/AuthContext';
import {
  fetchOpportunityById,
  fetchOrganizationsMap,
  formatDeadline,
  formatOpportunityType,
  formatRemoteParticipation,
  isDeadlineExpired,
  subscribeSavedOpportunityIds,
  toggleSavedOpportunity,
} from '../lib/opportunities';
import { useRouter } from '../lib/router';
import { getYouTubeEmbedUrl, isValidHttpsUrl } from '../lib/validation';
import type { Opportunity } from '../types/models';

export const OpportunityDetailPage: React.FC<{ opportunityId: string }> = ({ opportunityId }) => {
  const { navigate } = useRouter();
  const { firebaseUser, isVerifiedUser } = useAuth();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [isOrgVerified, setIsOrgVerified] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingBusy, setSavingBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([fetchOpportunityById(opportunityId), fetchOrganizationsMap()])
      .then(([opp, orgs]) => {
        if (!active) return;
        setOpportunity(opp);
        setIsOrgVerified(Boolean(opp?.organizationId && orgs[opp.organizationId]?.verified));
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('This opportunity could not be found or is not available.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [opportunityId]);

  useEffect(() => {
    if (!isVerifiedUser || !firebaseUser) {
      setSavedIds(new Set());
      return;
    }
    const unsub = subscribeSavedOpportunityIds(firebaseUser.uid, setSavedIds);
    return () => unsub();
  }, [isVerifiedUser, firebaseUser]);

  const handleToggleSave = async () => {
    if (!opportunity) return;
    if (!isVerifiedUser || !firebaseUser) {
      navigate(`/login?redirect=${encodeURIComponent(`/opportunity/${opportunity.id}`)}`);
      return;
    }
    setSavingBusy(true);
    try {
      await toggleSavedOpportunity(firebaseUser.uid, opportunity.id, savedIds.has(opportunity.id));
    } finally {
      setSavingBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-[#5C4028]" role="status">
        Loading opportunity details...
      </div>
    );
  }

  if (error || !opportunity) {
    return (
      <section className="max-w-2xl mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-start gap-2.5 text-red-900 mb-4">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-bold mb-1 text-[#3B2818]">Opportunity not found</h1>
            <p className="text-sm text-[#5C4028] m-0">
              {error || 'This listing may have been removed or has not been published yet.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A]"
        >
          Back to browse
        </button>
      </section>
    );
  }

  const expired = isDeadlineExpired(opportunity.deadline);
  const embedUrl = getYouTubeEmbedUrl(opportunity.videoUrl);
  const safeOfficialLink = isValidHttpsUrl(opportunity.officialLink)
    ? opportunity.officialLink
    : null;
  const isSaved = savedIds.has(opportunity.id);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
        className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#5C4028] hover:text-[#14402A]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to all opportunities</span>
      </a>

      <article className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <header className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-[#5C4028]/85">
            <span className="font-semibold text-[#2E7D4F]">
              {formatOpportunityType(opportunity.type)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {opportunity.location}, {opportunity.country}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRemoteParticipation(opportunity)}</span>
            {isOrgVerified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#14402A] font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-[#2E7D4F]" aria-hidden="true" />
                  Verified organization
                </span>
              </>
            )}
            {opportunity.status !== 'published' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-800">Status: {opportunity.status}</span>
              </>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-[#3B2818]">{opportunity.title}</h1>

          {opportunity.organizationName && (
            <p className="text-base font-medium text-[#5C4028] m-0">
              Offered by {opportunity.organizationName}
            </p>
          )}
        </header>

        {!embedUrl && (
          <OpportunityMediaImage
            slot={opportunity.type}
            loading="eager"
            className="aspect-[16/9] max-h-80 w-full rounded-xl border border-[#5C4028]/15"
          />
        )}

        {/* Key Facts */}
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-[#5C4028]/14 text-sm">
          <div>
            <dt className="text-[#5C4028]/80 font-medium">Deadline</dt>
            <dd className={`font-semibold tabular-nums mt-0.5 ${expired ? 'text-red-800' : 'text-[#3B2818]'}`}>
              {formatDeadline(opportunity.deadline)}
              {expired ? ' (Expired)' : ''}
            </dd>
          </div>
          <div>
            <dt className="text-[#5C4028]/80 font-medium">Location</dt>
            <dd className="font-semibold mt-0.5 text-[#3B2818]">
              {opportunity.location}, {opportunity.country}
            </dd>
          </div>
          <div>
            <dt className="text-[#5C4028]/80 font-medium">Format</dt>
            <dd className="font-semibold mt-0.5 text-[#3B2818]">
              {formatRemoteParticipation(opportunity)}
            </dd>
          </div>
        </dl>

        {/* Embedded YouTube Explainer */}
        {embedUrl && (
          <section aria-labelledby="video-heading" className="space-y-2">
            <h2 id="video-heading" className="text-lg font-bold text-[#3B2818]">
              Video explainer
            </h2>
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#5C4028]/18 bg-[#EFE6D8]">
              <iframe
                src={embedUrl}
                title={`Video explainer for ${opportunity.title}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>
        )}

        {/* Summary */}
        <section aria-labelledby="summary-heading" className="space-y-1.5">
          <h2 id="summary-heading" className="text-lg font-bold text-[#3B2818]">
            Summary
          </h2>
          <p className="text-base text-[#3B2818]/90 leading-relaxed m-0 whitespace-pre-line">
            {opportunity.summary}
          </p>
        </section>

        {/* Eligibility */}
        <section aria-labelledby="eligibility-heading" className="space-y-1.5">
          <h2 id="eligibility-heading" className="text-lg font-bold text-[#3B2818]">
            Eligibility
          </h2>
          <p className="text-base text-[#3B2818]/90 leading-relaxed m-0 whitespace-pre-line">
            {opportunity.eligibility}
          </p>
        </section>

        {/* Zero-Fee Notice */}
        <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818]">
          <strong>Zero-fee guarantee:</strong> Opportunity Hub only lists opportunities from official sources. Applicants never pay to apply.
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {safeOfficialLink && (
            <a
              href={safeOfficialLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors inline-flex items-center gap-2"
            >
              <span>Official page</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            disabled={savingBusy}
            aria-pressed={isSaved}
            onClick={handleToggleSave}
            className={`min-h-[44px] px-5 py-2.5 rounded-lg border font-semibold inline-flex items-center gap-2 transition-colors ${
              isSaved
                ? 'border-[#2E7D4F] bg-[#E8F3EC] text-[#14402A]'
                : 'border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] hover:bg-[#EFE6D8]'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isSaved ? 'fill-[#2E7D4F] text-[#2E7D4F]' : ''}`}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Saved' : 'Save opportunity'}</span>
          </button>
        </div>
      </article>
    </div>
  );
};
