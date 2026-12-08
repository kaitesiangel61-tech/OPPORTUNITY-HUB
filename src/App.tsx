import React, { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RouterProvider, useRouter } from './lib/router';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { ForgotPasswordPage, LoginPage, SignUpPage } from './pages/AuthPages';
import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage, TermsOfUsePage } from './pages/LegalPages';
import { ModerationPage } from './pages/ModerationPage';
import { MySubmissionsPage } from './pages/MySubmissionsPage';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage';
import { SubmitPage } from './pages/SubmitPage';
import type { UserRole } from './types/models';

const ProtectedRoute: React.FC<{
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { authLoading, isVerifiedUser, role } = useAuth();
  const { pathname, search, navigate } = useRouter();

  useEffect(() => {
    if (!authLoading && !isVerifiedUser) {
      const target = encodeURIComponent(pathname + search);
      navigate(`/login?redirect=${target}`, { replace: true });
    }
  }, [authLoading, isVerifiedUser, pathname, search, navigate]);

  if (authLoading || !isVerifiedUser) {
    return (
      <div className="py-12 text-center text-sm text-[#14402A]/80" role="status">
        Checking your session...
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <section className="max-w-lg mx-auto bg-white border border-[#14402A]/15 rounded-2xl p-6 shadow-sm">
        <h1 className="text-2xl font-bold mb-2">Access restricted</h1>
        <p className="text-sm text-[#14402A]/85 mb-4">
          Your account role does not have permission to view this page.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white font-semibold hover:bg-[#14402A]"
        >
          Return Home
        </button>
      </section>
    );
  }

  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const { pathname } = useRouter();

  if (pathname === '/login') {
    return <LoginPage />;
  }
  if (pathname === '/signup') {
    return <SignUpPage />;
  }
  if (pathname === '/forgot-password') {
    return <ForgotPasswordPage />;
  }
  if (pathname === '/submit') {
    return (
      <ProtectedRoute>
        <SubmitPage />
      </ProtectedRoute>
    );
  }
  if (pathname === '/my-submissions') {
    return (
      <ProtectedRoute>
        <MySubmissionsPage />
      </ProtectedRoute>
    );
  }
  if (pathname === '/moderation') {
    return (
      <ProtectedRoute allowedRoles={['moderator', 'admin']}>
        <ModerationPage />
      </ProtectedRoute>
    );
  }
  if (pathname === '/admin') {
    return (
      <ProtectedRoute allowedRoles={['admin']}>
        <AdminPage />
      </ProtectedRoute>
    );
  }
  if (pathname === '/account') {
    return (
      <ProtectedRoute>
        <AccountPage />
      </ProtectedRoute>
    );
  }
  if (pathname === '/privacy') {
    return <PrivacyPolicyPage />;
  }
  if (pathname === '/terms') {
    return <TermsOfUsePage />;
  }
  if (pathname.startsWith('/opportunity/')) {
    const id = pathname.slice('/opportunity/'.length).split('/')[0] ?? '';
    return <OpportunityDetailPage opportunityId={decodeURIComponent(id)} />;
  }

  return <HomePage />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RouterProvider>
          <Layout>
            <AppRoutes />
          </Layout>
        </RouterProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
