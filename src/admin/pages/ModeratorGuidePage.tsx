import React from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Scale,
  ShieldCheck,
} from 'lucide-react';

export const ModeratorGuidePage: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">
          Moderator verification guide
        </h1>
        <p className="text-sm text-[#5C4028] m-0 mt-1">
          A one-page checklist for verifying every opportunity listing before approving it for the public Opportunity Hub directory.
        </p>
      </div>

      <article className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-6 sm:p-8 space-y-6">
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-[#2E7D4F]">
            <ExternalLink className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#3B2818] m-0">
              1. Verify the official link and source
            </h2>
          </div>
          <ul className="m-0 pl-5 text-sm text-[#3B2818]/90 space-y-1.5 leading-relaxed">
            <li>
              Open the <strong>Official link</strong> in a new tab and confirm it loads over{' '}
              <code className="text-xs bg-[#EFE6D8] text-[#3B2818] px-1 py-0.5 rounded">https://</code> on the genuine issuing institution&apos;s domain (for example, the university, ministry, UN agency, or employer website).
            </li>
            <li>
              Replace aggregator, blog, or social-media repost links with the primary announcement URL whenever available.
            </li>
            <li>
              Before clicking <strong>Approve</strong>, fill in <strong>Source name</strong> (at least 2 characters), <strong>Source URL</strong> (when different or supporting), and <strong>Date checked</strong> (<code className="text-xs bg-[#EFE6D8] text-[#3B2818] px-1 py-0.5 rounded">YYYY-MM-DD</code>). Firestore rules block publication if these fields are blank.
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#5C4028]/14">
          <div className="flex items-center gap-2 text-[#2E7D4F]">
            <CalendarCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#3B2818] m-0">
              2. Check deadline, location, and participation mode
            </h2>
          </div>
          <ul className="m-0 pl-5 text-sm text-[#3B2818]/90 space-y-1.5 leading-relaxed">
            <li>
              Confirm the application deadline matches the official page and has not already passed. If an item is expired, mark it <strong>Expired</strong> or reject/request an updated cycle link.
            </li>
            <li>
              Confirm <strong>Type</strong> (<code className="text-xs bg-[#EFE6D8] text-[#3B2818] px-1 py-0.5 rounded">education</code>, <code className="text-xs bg-[#EFE6D8] text-[#3B2818] px-1 py-0.5 rounded">work</code>, or <code className="text-xs bg-[#EFE6D8] text-[#3B2818] px-1 py-0.5 rounded">internships</code>), <strong>Location</strong>, <strong>Country</strong>, and <strong>Remote participation</strong> (<strong>On-site</strong>, <strong>Remote</strong>, or <strong>Both</strong>).
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#5C4028]/14">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#3B2818] m-0">
              3. Review fee warnings and scam signals
            </h2>
          </div>
          <ul className="m-0 pl-5 text-sm text-[#3B2818]/90 space-y-1.5 leading-relaxed">
            <li>
              Listings mentioning <strong>application fee</strong>, <strong>processing fee</strong>, or <strong>placement fee</strong> trigger an advisory warning banner.
            </li>
            <li>
              <strong>Verified-user fee policy:</strong> Official fees disclosed by verified users or trusted institutions (such as standard university application fees) are acceptable only when clearly stated and corroborated by the official source page.
            </li>
            <li>
              Immediately <strong>Reject</strong> any listing requesting unofficial payments, personal mobile-money transfers, or third-party placement fees not explicitly documented on an official domain.
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#5C4028]/14">
          <div className="flex items-center gap-2 text-[#2E7D4F]">
            <FileCheck2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#3B2818] m-0">
              4. Check summary, eligibility, and explainer video
            </h2>
          </div>
          <ul className="m-0 pl-5 text-sm text-[#3B2818]/90 space-y-1.5 leading-relaxed">
            <li>
              Verify the <strong>Summary</strong> is clear, accurate, free of promotional hype, and within the 400-character limit.
            </li>
            <li>
              Verify <strong>Eligibility</strong> states clear applicant criteria (degree level, nationality/region, experience) matching the official page.
            </li>
            <li>
              If an optional <strong>YouTube URL</strong> is attached, preview it briefly to confirm it explains the actual opportunity and is not misleading.
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#5C4028]/14">
          <div className="flex items-center gap-2 text-[#2E7D4F]">
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#3B2818] m-0">
              5. Choose the right review action
            </h2>
          </div>
          <ul className="m-0 pl-5 text-sm text-[#3B2818]/90 space-y-1.5 leading-relaxed">
            <li>
              <strong>Approve:</strong> Publishes the listing to the public Opportunity Hub site and records your UID and source verification in the audit log.
            </li>
            <li>
              <strong>Request changes (requires reason):</strong> Returns the item to the queue with actionable instructions when details are incomplete or unclear.
            </li>
            <li>
              <strong>Reject (requires reason):</strong> Blocks misleading, duplicate, unauthorized-fee, or non-official listings.
            </li>
            <li>
              <strong>Edit / Remove published listings:</strong> All edits to published listings are logged; removing a published listing requires a reason and preserves the record for accountability.
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#5C4028]/14">
          <div className="flex items-center gap-2 text-[#5C4028]">
            <Scale className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#3B2818] m-0">
              6. Escalating legal or sensitive questions
            </h2>
          </div>
          <p className="text-sm text-[#3B2818]/90 m-0 leading-relaxed">
            Do not decide legal questions silently. If a listing raises copyright/trademark takedown concerns, privacy/personal-data exposure, impersonation, or regulatory compliance questions, pause publication using <strong>Request changes</strong> (or <strong>Remove</strong> if already live) and escalate immediately to a platform Admin.
          </p>
        </section>

        <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/18 text-xs text-[#3B2818] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="m-0">
            Every approval, change request, rejection, edit, removal, CSV import, organization verification, and role change is permanently recorded in the read-only Audit Log.
          </p>
        </div>
      </article>
    </div>
  );
};
