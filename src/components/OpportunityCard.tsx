import React from 'react';
import { Bookmark, CheckCircle2, ExternalLink } from 'lucide-react';
import {
  formatDeadline,
  formatOpportunityType,
  formatRemoteParticipation,
  isDeadlineExpired,
} from '../lib/opportunities';
import { useRouter } from '../lib/router';
import { getYouTubeEmbedUrl, isValidHttpsUrl } from '../lib/validation';
import type { Opportunity } from '../types/models';
import { OpportunityMediaImage } from './OpportunityMediaImage';

export type HomeViewMode = 'combined' | 'videos' | 'listings';

interface OpportunityCardProps {
  opportunity: Opportunity;
  viewMode: HomeViewMode;
  isOrgVerified: boolean;
  isSaved: boolean;
  savingBusy?: boolean;
  onToggleSave: (opportunityId: string) => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  viewMode,
  isOrgVerified,
  isSaved,
  savingBusy = false,
  onToggleSave,
}) => {
  const { navigate } = useRouter();
  const expired = isDeadlineExpired(opportunity.deadline);
  const embedUrl = getYouTubeEmbedUrl(opportunity.videoUrl);
  const showVideoEmbed = Boolean((viewMode === 'videos' || viewMode === 'combined') && embedUrl);
  const showCategoryImage = !showVideoEmbed && viewMode !== 'videos';
  const safeOfficialLink = isValidHttpsUrl(opportunity.officialLink)
    ? opportunity.officialLink
    : null;

  const detailPath = `/opportunity/${opportunity.id}`;

  const handleDetailClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate(detailPath);
  };

  return (
    <article className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
      <div className="space-y-3">
        {/* Clean unboxed metadata kicker */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#5C4028]/85">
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
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2E7D4F]" aria-hidden="true" />
                Verified organization
              </span>
            </>
          )}
          {expired && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-red-800">Expired</span>
            </>
          )}
        </div>

        <h2 className="text-xl font-bold leading-snug text-[#3B2818]">
          <a
            href={detailPath}
            onClick={handleDetailClick}
            className="hover:text-[#2E7D4F] underline-offset-4 hover:underline"
          >
            {opportunity.title}
          </a>
        </h2>

        {opportunity.organizationName && (
          <p className="text-sm font-medium text-[#5C4028] m-0">
            {opportunity.organizationName}
          </p>
        )}

        {/* Video explainer section for Videos or Combined modes */}
        {showVideoEmbed && embedUrl && (
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#5C4028]/15 bg-[#EFE6D8]">
            <iframe
              src={embedUrl}
              title={`Video explainer for ${opportunity.title}`}
              className="w-full h-full"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        {/* Category editorial picture when no video player is shown */}
        {showCategoryImage && (
          <a
            href={detailPath}
            onClick={handleDetailClick}
            className="block rounded-xl focus-visible:outline-offset-2"
            tabIndex={-1}
            aria-hidden="true"
          >
            <OpportunityMediaImage
              slot={opportunity.type}
              alt=""
              className="aspect-[4/3] w-full rounded-xl border border-[#5C4028]/15"
            />
          </a>
        )}

        {/* Written summary for Listings or Combined modes */}
        {viewMode !== 'videos' && (
          <p className="text-sm text-[#3B2818]/85 leading-relaxed m-0">
            {opportunity.summary}
          </p>
        )}
      </div>

      {/* Footer metadata and actions */}
      <div className="pt-3 border-t border-[#5C4028]/12 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <span className="text-[#5C4028]/80">Deadline: </span>
          <span className={`font-semibold tabular-nums ${expired ? 'text-red-800' : 'text-[#3B2818]'}`}>
            {formatDeadline(opportunity.deadline)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={savingBusy}
            aria-pressed={isSaved}
            onClick={() => onToggleSave(opportunity.id)}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isSaved
                ? 'border-[#2E7D4F] bg-[#E8F3EC] text-[#14402A]'
                : 'border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] hover:bg-[#EFE6D8]'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isSaved ? 'fill-[#2E7D4F] text-[#2E7D4F]' : ''}`}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          {safeOfficialLink && (
            <a
              href={safeOfficialLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Official page</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
};
