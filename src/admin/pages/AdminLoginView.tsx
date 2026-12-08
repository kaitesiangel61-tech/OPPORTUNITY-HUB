import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, MailCheck } from 'lucide-react';
import { PasswordInput } from '../../components/PasswordInput';
import { SeedlingLogo } from '../../components/SeedlingLogo';
import { useAdminAuth } from '../context/AdminAuthContext';

export const AdminLoginView: React.FC = () => {
  const {
    firebaseUser,
    needsVerification,
    signIn,
    signInWithGoogle,
    resetPassword,
    resendVerification,
    refreshVerification,
    signOut,
  } = useAdminAuth();

  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Please enter both your staff email and password.');
      return;
    }

    setBusy(true);
    try {
      const res = await signIn(email, password);
      if (!res.ok && res.error) {
        setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok && res.error) {
        setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim()) {
      setError('Please enter your account email address.');
      return;
    }

    setBusy(true);
    try {
      const res = await resetPassword(email);
      if (res.ok) {
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await resendVerification();
      if (res.ok) setNotice(res.message);
      else setError(res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerified = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const ok = await refreshVerification();
      if (!ok) {
        setError('Your email is still marked unverified. Please click the verification link in your inbox first.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#3B2818] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/18 flex items-center justify-center shrink-0">
            <SeedlingLogo className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight m-0 text-[#3B2818]">Opportunity Hub Admin</h1>
            <p className="text-xs text-[#5C4028] m-0">Private staff operations console</p>
          </div>
        </div>

        {needsVerification && firebaseUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#2E7D4F]/30 flex items-start gap-2.5 text-sm">
              <MailCheck className="w-5 h-5 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold m-0 mb-1 text-[#3B2818]">Verify your email address</p>
                <p className="text-[#5C4028] m-0">
                  Signed in as <strong>{firebaseUser.email}</strong>. Staff access requires a verified email address.
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div role="status" className="p-3 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleRefreshVerified}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
              >
                {busy ? 'Checking...' : 'I have verified my email'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResend}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] disabled:opacity-60"
              >
                Resend verification email
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void signOut()}
                className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold text-[#5C4028] hover:text-[#3B2818] hover:bg-[#EFE6D8]"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : mode === 'reset' ? (
          <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
            <div>
              <h2 className="text-lg font-bold mb-1 text-[#3B2818]">Reset staff password</h2>
              <p className="text-sm text-[#5C4028] m-0">
                Enter your staff email address to receive a password reset link.
              </p>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div role="status" className="p-3 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            <div>
              <label htmlFor="admin-reset-email" className="block text-sm font-semibold mb-1.5">
                Email address
              </label>
              <input
                id="admin-reset-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
            >
              {busy ? 'Sending link...' : 'Send reset link'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/22 text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8]"
            >
              Back to sign in
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2 text-xs text-[#5C4028] bg-[#EFE6D8] border border-[#5C4028]/15 rounded-lg p-3">
              <Lock className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Restricted to authorized Opportunity Hub moderators and administrators.
              </span>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="admin-login-email" className="block text-sm font-semibold mb-1.5">
                  Staff email
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-login-password" className="block text-sm font-semibold">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-xs font-semibold text-[#2E7D4F] hover:text-[#14402A] underline-offset-2 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <PasswordInput
                  id="admin-login-password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
              >
                {busy ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-[#5C4028]/15" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-[#FFFDF9] px-2 text-[#5C4028]/75">or</span>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] disabled:opacity-60"
            >
              Sign in with Google
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
