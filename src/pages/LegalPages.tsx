import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from '../lib/router';

export const PrivacyPolicyPage: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <article className="max-w-3xl mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
        className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#5C4028] hover:text-[#14402A]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to browse</span>
      </a>

      <header className="space-y-2 border-b border-[#5C4028]/14 pb-4">
        <p className="text-sm font-semibold text-amber-900 m-0">
          Draft Pending Legal Review
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Privacy Policy (Draft)</h1>
      </header>

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950">
        <strong>Notice:</strong> This Privacy Policy is a placeholder draft pending formal legal review before public launch. It must not be relied upon as final legal text.
      </div>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#3B2818]">1. Information We Collect</h2>
        <p className="text-sm text-[#3B2818]/85 m-0">
          When you create an account, we store your display name, email verification status, assigned platform role, submitted opportunity records, and saved bookmarks in Firebase Authentication and Cloud Firestore. Visitors browsing public listings do not need an account.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#3B2818]">2. Your Controls</h2>
        <p className="text-sm text-[#3B2818]/85 m-0">
          Verified account holders can export their profile, submissions, and saved bookmarks as JSON, or delete their account directly from the My Account page.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#3B2818]">3. Open Legal Questions for Review</h2>
        <ul className="list-disc pl-5 text-sm text-[#3B2818]/85 space-y-1.5">
          <li>Define retention periods for rejected/removed opportunity submissions and immutable moderation audit logs.</li>
          <li>Confirm whether published opportunities submitted by a deleted user should be anonymized or removed upon account deletion.</li>
          <li>Confirm governing data protection jurisdiction and compliance notices (e.g., Uganda Data Protection and Privacy Act, 2019 and/or GDPR).</li>
          <li>Review third-party sub-processor disclosures for Google Firebase and embedded YouTube players.</li>
        </ul>
      </section>
    </article>
  );
};

export const TermsOfUsePage: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <article className="max-w-3xl mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
        className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#5C4028] hover:text-[#14402A]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to browse</span>
      </a>

      <header className="space-y-2 border-b border-[#5C4028]/14 pb-4">
        <p className="text-sm font-semibold text-amber-900 m-0">
          Draft Pending Legal Review
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Terms of Use (Draft)</h1>
      </header>

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950">
        <strong>Notice:</strong> These Terms of Use are a placeholder draft pending formal legal review before public launch. They must not be relied upon as final legal terms.
      </div>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#3B2818]">1. Platform Role</h2>
        <p className="text-sm text-[#3B2818]/85 m-0">
          Opportunity Hub aggregates links and short explainers for existing third-party education, work, and internship opportunities. Opportunity Hub does not offer, administer, or guarantee selection for any listed opportunity.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#3B2818]">2. Zero Application Fee Policy</h2>
        <p className="text-sm text-[#3B2818]/85 m-0">
          Applicants never pay to apply through Opportunity Hub. Submissions that request application, processing, or placement fees are strictly prohibited and rejected during moderation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-[#3B2818]">3. Open Legal Questions for Review</h2>
        <ul className="list-disc pl-5 text-sm text-[#3B2818]/85 space-y-1.5">
          <li>Finalize liability disclaimers regarding external official links, deadline changes, and third-party website availability.</li>
          <li>Specify contributor content license terms and takedown/dispute procedures for listed organizations.</li>
          <li>Confirm governing law, venue, and age-eligibility requirements for contributors.</li>
        </ul>
      </section>
    </article>
  );
};
