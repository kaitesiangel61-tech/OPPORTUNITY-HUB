import React, { useEffect, useState } from 'react';
import { MailCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../lib/router';
import { FIELD_LIMITS } from '../lib/validation';

function getSafeRedirect(rawRedirect: string | null): string {
  if (!rawRedirect) return '/';
  if (rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')) {
    return rawRedirect;
  }
  return '/';
}

const GoogleMark: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

const VerificationCard: React.FC<{ email?: string | null; onVerified: () => void }> = ({
  email,
  onVerified,
}) => {
  const { resendVerification, refreshVerification, signOut } = useAuth();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleResend = async () => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const res = await resendVerification();
    if (res.ok) {
      setStatusMessage(res.message);
    } else {
      setErrorMessage(res.message);
    }
    setBusy(false);
  };

  const handleCheck = async () => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const verified = await refreshVerification();
    setBusy(false);
    if (verified) {
      onVerified();
    } else {
      setErrorMessage(
        'Your email is still marked as unverified. Please open the verification link in your inbox and try again.'
      );
    }
  };

  return (
    <section
      aria-labelledby="verify-heading"
      className="max-w-md mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm"
    >
      <div className="flex items-center gap-3 mb-3">
        <MailCheck className="w-6 h-6 text-[#2E7D4F] shrink-0" aria-hidden="true" />
        <h1 id="verify-heading" className="text-2xl font-bold text-[#3B2818]">
          Verify your email
        </h1>
      </div>
      <p className="text-sm text-[#5C4028] mb-4">
        We sent a verification link{email ? ` to ${email}` : ''}. You must verify your email address before signing in or submitting opportunities.
      </p>

      {statusMessage && (
        <div
          role="status"
          className="mb-4 p-3 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleCheck}
          disabled={busy}
          className="min-h-[44px] w-full px-4 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors disabled:opacity-60"
        >
          {busy ? 'Checking...' : 'I have verified my email'}
        </button>

        <button
          type="button"
          onClick={handleResend}
          disabled={busy}
          className="min-h-[44px] w-full px-4 py-2.5 rounded-lg border border-[#5C4028]/25 text-[#3B2818] font-semibold hover:bg-[#EFE6D8] transition-colors disabled:opacity-60"
        >
          Resend verification email
        </button>

        <button
          type="button"
          onClick={() => void signOut()}
          className="min-h-[44px] w-full px-4 py-2 text-sm text-[#5C4028] underline underline-offset-4 hover:text-[#3B2818]"
        >
          Use a different email
        </button>
      </div>
    </section>
  );
};

export const LoginPage: React.FC = () => {
  const { navigate, getQueryParam } = useRouter();
  const { signIn, signInWithGoogle, isVerifiedUser, needsVerification, firebaseUser } = useAuth();
  const redirectTarget = getSafeRedirect(getQueryParam('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isVerifiedUser) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isVerifiedUser, navigate, redirectTarget]);

  if (needsVerification) {
    return (
      <VerificationCard
        email={firebaseUser?.email}
        onVerified={() => navigate(redirectTarget, { replace: true })}
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    const result = await signIn(email, password);
    setSubmitting(false);

    if (result.ok) {
      navigate(redirectTarget, { replace: true });
    } else if (result.error) {
      setError(result.error);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    const result = await signInWithGoogle();
    setSubmitting(false);
    if (result.ok) {
      navigate(redirectTarget, { replace: true });
    } else if (result.error) {
      setError(result.error);
    }
  };

  return (
    <section
      aria-labelledby="login-heading"
      className="max-w-md mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm"
    >
      <h1 id="login-heading" className="text-2xl sm:text-3xl font-bold mb-2 text-[#3B2818]">
        Sign in
      </h1>
      <p className="text-sm text-[#5C4028] mb-6">
        Sign in with your verified email address to submit opportunities, save listings, or manage your account.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold mb-1.5">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-semibold">
              Password
            </label>
            <a
              href="/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                navigate('/forgot-password');
              }}
              className="text-sm text-[#2E7D4F] underline underline-offset-4 hover:text-[#14402A]"
            >
              Forgot password?
            </a>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors disabled:opacity-60"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-[#5C4028]/15" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-[#FFFDF9] px-2 text-[#5C4028]/75">or</span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={submitting}
        className="min-h-[44px] w-full px-5 py-2.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] font-semibold hover:bg-[#EFE6D8] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2.5"
      >
        <GoogleMark />
        <span>Continue with Google</span>
      </button>

      <p className="mt-6 text-sm text-center text-[#5C4028]">
        New to Opportunity Hub?{' '}
        <a
          href="/signup"
          onClick={(e) => {
            e.preventDefault();
            navigate(
              redirectTarget !== '/'
                ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
                : '/signup'
            );
          }}
          className="font-semibold text-[#2E7D4F] underline underline-offset-4 hover:text-[#14402A]"
        >
          Create an account
        </a>
      </p>
    </section>
  );
};

export const SignUpPage: React.FC = () => {
  const { navigate, getQueryParam } = useRouter();
  const { signUp, signInWithGoogle, isVerifiedUser, needsVerification, firebaseUser } = useAuth();
  const redirectTarget = getSafeRedirect(getQueryParam('redirect'));

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isVerifiedUser) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isVerifiedUser, navigate, redirectTarget]);

  if (needsVerification) {
    return (
      <VerificationCard
        email={firebaseUser?.email}
        onVerified={() => navigate(redirectTarget, { replace: true })}
      />
    );
  }

  const handleGoogleSignUp = async () => {
    setError(null);
    setSubmitting(true);
    const result = await signInWithGoogle();
    setSubmitting(false);

    if (result.ok) {
      navigate(redirectTarget, { replace: true });
    } else if (result.error) {
      setError(result.error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = displayName.trim();
    if (trimmedName.length < FIELD_LIMITS.USER_DISPLAY_NAME_MIN) {
      setError('Please enter a display name.');
      return;
    }
    if (trimmedName.length > FIELD_LIMITS.USER_DISPLAY_NAME_MAX) {
      setError(`Display name must be ${FIELD_LIMITS.USER_DISPLAY_NAME_MAX} characters or fewer.`);
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await signUp(trimmedName, email, password);
    setSubmitting(false);

    if (!result.ok && result.error) {
      setError(result.error);
    }
  };

  return (
    <section
      aria-labelledby="signup-heading"
      className="max-w-md mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm"
    >
      <h1 id="signup-heading" className="text-2xl sm:text-3xl font-bold mb-2 text-[#3B2818]">
        Create an account
      </h1>
      <p className="text-sm text-[#5C4028] mb-6">
        Sign up with Google or email to save opportunities and submit verified listings.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleSignUp}
        disabled={submitting}
        className="min-h-[44px] w-full px-5 py-2.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] font-semibold hover:bg-[#EFE6D8] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2.5"
      >
        <GoogleMark />
        <span>Sign up with Google</span>
      </button>

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-[#5C4028]/15" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-[#FFFDF9] px-2 text-[#5C4028]/75">or register with email</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="signup-name" className="block text-sm font-semibold mb-1.5">
            Display name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            maxLength={FIELD_LIMITS.USER_DISPLAY_NAME_MAX}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-sm font-semibold mb-1.5">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            maxLength={FIELD_LIMITS.USER_EMAIL_MAX}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
          />
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-sm font-semibold mb-1.5">
            Password (minimum 6 characters)
          </label>
          <PasswordInput
            id="signup-password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="signup-confirm" className="block text-sm font-semibold mb-1.5">
            Confirm password
          </label>
          <PasswordInput
            id="signup-confirm"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-sm text-center text-[#5C4028]">
        Already have an account?{' '}
        <a
          href="/login"
          onClick={(e) => {
            e.preventDefault();
            navigate(
              redirectTarget !== '/'
                ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                : '/login'
            );
          }}
          className="font-semibold text-[#2E7D4F] underline underline-offset-4 hover:text-[#14402A]"
        >
          Sign in
        </a>
      </p>
    </section>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { navigate } = useRouter();
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    const res = await resetPassword(email);
    setSubmitting(false);

    if (res.ok) {
      setMessage(res.message);
    } else {
      setError(res.message);
    }
  };

  return (
    <section
      aria-labelledby="forgot-heading"
      className="max-w-md mx-auto bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm"
    >
      <h1 id="forgot-heading" className="text-2xl sm:text-3xl font-bold mb-2 text-[#3B2818]">
        Reset your password
      </h1>
      <p className="text-sm text-[#5C4028] mb-6">
        Enter the email address linked to your account and we will send password reset instructions.
      </p>

      {message && (
        <div
          role="status"
          className="mb-5 p-3.5 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{message}</span>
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reset-email" className="block text-sm font-semibold mb-1.5">
            Email address
          </label>
          <input
            id="reset-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full px-5 py-2.5 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A] transition-colors disabled:opacity-60"
        >
          {submitting ? 'Sending...' : 'Send reset link'}
        </button>
      </form>

      <p className="mt-6 text-sm text-center">
        <a
          href="/login"
          onClick={(e) => {
            e.preventDefault();
            navigate('/login');
          }}
          className="font-semibold text-[#2E7D4F] underline underline-offset-4 hover:text-[#14402A]"
        >
          Back to sign in
        </a>
      </p>
    </section>
  );
};
