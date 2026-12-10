import React from 'react';
import { Home, PlusCircle, FolderCheck, ShieldCheck, User } from 'lucide-react';
import { SeedlingLogo } from './SeedlingLogo';
import { UserAvatar } from './UserAvatar';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../lib/router';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { pathname, navigate } = useRouter();
  const { isVerifiedUser, role, profile, firebaseUser } = useAuth();
  const displayName =
    profile?.displayName ||
    firebaseUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    'Account';

  const isModeratorOrAdmin = role === 'moderator' || role === 'admin';
  const isAdmin = role === 'admin';

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  const navLinkClass = (path: string) =>
    `min-h-[44px] inline-flex items-center px-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
      pathname === path
        ? 'border-[#2E7D4F] text-[#14402A] font-semibold'
        : 'border-transparent text-[#5C4028] hover:text-[#14402A] hover:border-[#5FAE6E]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EFE6] text-[#3B2818]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#14402A] focus:text-white focus:rounded-lg"
      >
        Skip to main content
      </a>

      {/* Sticky Top Navigation (3 zones) */}
      <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-sm border-b border-[#5C4028]/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand mark */}
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="inline-flex items-center gap-2.5 min-h-[44px] text-lg sm:text-xl font-bold tracking-tight text-[#3B2818] whitespace-nowrap shrink-0 font-heading"
          >
            <SeedlingLogo className="w-7 h-7" />
            <span>Opportunity Hub</span>
          </a>

          {/* Zone 2: Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
            <a href="/" onClick={(e) => handleNavClick(e, '/')} className={navLinkClass('/')}>
              Browse
            </a>
            <a href="/submit" onClick={(e) => handleNavClick(e, '/submit')} className={navLinkClass('/submit')}>
              Submit
            </a>
            {isVerifiedUser && (
              <a
                href="/my-submissions"
                onClick={(e) => handleNavClick(e, '/my-submissions')}
                className={navLinkClass('/my-submissions')}
              >
                My Submissions
              </a>
            )}
            {isModeratorOrAdmin && (
              <a
                href="/moderation"
                onClick={(e) => handleNavClick(e, '/moderation')}
                className={navLinkClass('/moderation')}
              >
                Moderation
              </a>
            )}
            {isAdmin && (
              <a href="/admin" onClick={(e) => handleNavClick(e, '/admin')} className={navLinkClass('/admin')}>
                Admin
              </a>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {isVerifiedUser ? (
              <a
                href="/account"
                onClick={(e) => handleNavClick(e, '/account')}
                className="min-h-[44px] pl-2.5 pr-4 py-1.5 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <UserAvatar
                  name={displayName}
                  photoUrl={firebaseUser?.photoURL}
                  size="sm"
                />
                <span className="max-w-[140px] truncate">{displayName}</span>
              </a>
            ) : (
              <div className="flex items-center gap-2">
                <a
                  href="/signup"
                  onClick={(e) => handleNavClick(e, '/signup')}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] transition-colors inline-flex items-center whitespace-nowrap shrink-0"
                >
                  Sign up
                </a>
                <a
                  href="/login"
                  onClick={(e) => handleNavClick(e, '/login')}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] transition-colors inline-flex items-center whitespace-nowrap shrink-0"
                >
                  Sign in
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-10">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#5C4028]/18 bg-[#EAE0D0] pb-20 md:pb-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#4A3222]">
          <p className="m-0">
            Opportunity Hub aggregates official education, work, and internship links. Applicants never pay to apply.
          </p>
          <div className="flex items-center gap-5 shrink-0">
            <a
              href="/privacy"
              onClick={(e) => handleNavClick(e, '/privacy')}
              className="min-h-[44px] inline-flex items-center underline underline-offset-4 hover:text-[#14402A] whitespace-nowrap"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => handleNavClick(e, '/terms')}
              className="min-h-[44px] inline-flex items-center underline underline-offset-4 hover:text-[#14402A] whitespace-nowrap"
            >
              Terms of Use
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (compact <= 64px for thumb ergonomics) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-t border-[#5C4028]/18"
      >
        <div
          className={`grid h-16 items-center ${
            isModeratorOrAdmin ? 'grid-cols-5' : isVerifiedUser ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className={`min-h-[44px] flex flex-col items-center justify-center text-[11px] font-medium ${
              pathname === '/' ? 'text-[#2E7D4F] font-semibold' : 'text-[#5C4028]'
            }`}
          >
            <Home className="w-5 h-5 mb-0.5" aria-hidden="true" />
            <span>Browse</span>
          </a>

          <a
            href="/submit"
            onClick={(e) => handleNavClick(e, '/submit')}
            className={`min-h-[44px] flex flex-col items-center justify-center text-[11px] font-medium ${
              pathname === '/submit' ? 'text-[#2E7D4F] font-semibold' : 'text-[#5C4028]'
            }`}
          >
            <PlusCircle className="w-5 h-5 mb-0.5" aria-hidden="true" />
            <span>Submit</span>
          </a>

          {isVerifiedUser && (
            <a
              href="/my-submissions"
              onClick={(e) => handleNavClick(e, '/my-submissions')}
              className={`min-h-[44px] flex flex-col items-center justify-center text-[11px] font-medium ${
                pathname === '/my-submissions' ? 'text-[#2E7D4F] font-semibold' : 'text-[#5C4028]'
              }`}
            >
              <FolderCheck className="w-5 h-5 mb-0.5" aria-hidden="true" />
              <span>Mine</span>
            </a>
          )}

          {isModeratorOrAdmin && (
            <a
              href={isAdmin && pathname === '/admin' ? '/admin' : '/moderation'}
              onClick={(e) => handleNavClick(e, '/moderation')}
              className={`min-h-[44px] flex flex-col items-center justify-center text-[11px] font-medium ${
                pathname === '/moderation' || pathname === '/admin'
                  ? 'text-[#2E7D4F] font-semibold'
                  : 'text-[#5C4028]'
              }`}
            >
              <ShieldCheck className="w-5 h-5 mb-0.5" aria-hidden="true" />
              <span>Review</span>
            </a>
          )}

          <a
            href={isVerifiedUser ? '/account' : '/login'}
            onClick={(e) => handleNavClick(e, isVerifiedUser ? '/account' : '/login')}
            className={`min-h-[44px] flex flex-col items-center justify-center text-[11px] font-medium ${
              pathname === '/account' || pathname === '/login'
                ? 'text-[#2E7D4F] font-semibold'
                : 'text-[#5C4028]'
            }`}
          >
            {isVerifiedUser ? (
              <UserAvatar
                name={displayName}
                photoUrl={firebaseUser?.photoURL}
                size="sm"
                className="w-5 h-5 text-[10px] mb-0.5"
              />
            ) : (
              <User className="w-5 h-5 mb-0.5" aria-hidden="true" />
            )}
            <span className="max-w-[64px] truncate">
              {isVerifiedUser ? displayName : 'Sign in'}
            </span>
          </a>
        </div>
      </nav>
    </div>
  );
};
