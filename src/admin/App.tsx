import React from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AdminLayout } from './components/AdminLayout';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { AdminRouterProvider, useAdminRouter } from './lib/adminRouter';
import { AdminLoginView } from './pages/AdminLoginView';
import { AllOpportunitiesPage } from './pages/AllOpportunitiesPage';
import { BulkImportPage } from './pages/BulkImportPage';
import { DashboardPage } from './pages/DashboardPage';
import { NotAuthorizedView } from './pages/NotAuthorizedView';
import { ReviewQueuePage } from './pages/ReviewQueuePage';
import { SingleEntryPage } from './pages/SingleEntryPage';

const StepPendingPanel: React.FC<{ title: string; stepLabel: string; description: string }> = ({
  title,
  stepLabel,
  description,
}) => (
  <section className="bg-white border border-[#14402A]/15 rounded-xl p-6 space-y-2">
    <p className="text-xs font-semibold text-[#2E7D4F] m-0">{stepLabel}</p>
    <h1 className="text-2xl font-bold m-0">{title}</h1>
    <p className="text-sm text-[#14402A]/80 m-0 max-w-2xl">{description}</p>
  </section>
);

const AdminProtectedContent: React.FC = () => {
  const { firebaseUser, needsVerification, authLoading, isStaff, isAdmin } = useAdminAuth();
  const { route } = useAdminRouter();

  if (authLoading) {
    return (
      <div
        className="min-h-screen bg-[#F4F9F5] text-[#14402A] flex items-center justify-center p-6 text-sm"
        role="status"
      >
        Verifying staff session...
      </div>
    );
  }

  if (!firebaseUser || needsVerification) {
    return <AdminLoginView />;
  }

  if (!isStaff) {
    return <NotAuthorizedView />;
  }

  const renderRoute = () => {
    if (route === '/' || route === '') {
      return <DashboardPage />;
    }
    if (route === '/add') {
      return <SingleEntryPage />;
    }
    if (route === '/import') {
      return <BulkImportPage />;
    }
    if (route === '/review') {
      return <ReviewQueuePage />;
    }
    if (route === '/opportunities') {
      return <AllOpportunitiesPage />;
    }
    if (route === '/organizations') {
      if (!isAdmin) {
        return (
          <StepPendingPanel
            title="Admin access required"
            stepLabel="Role restriction"
            description="Only admins can manage organizations and verification status."
          />
        );
      }
      return (
        <StepPendingPanel
          title="Organizations"
          stepLabel="Scheduled for Step 7"
          description="Admin organization management (name, website, private contact email, country, verified flag) will be added in Step 7."
        />
      );
    }
    if (route === '/users') {
      if (!isAdmin) {
        return (
          <StepPendingPanel
            title="Admin access required"
            stepLabel="Role restriction"
            description="Only admins can view users and manage staff roles."
          />
        );
      }
      return (
        <StepPendingPanel
          title="Users and roles"
          stepLabel="Scheduled for Step 8"
          description="Admin user directory and role assignment (blocking self-role changes) will be added in Step 8."
        />
      );
    }
    if (route === '/audit') {
      return (
        <StepPendingPanel
          title="Audit log"
          stepLabel="Scheduled for Step 9"
          description="Read-only immutable audit trail searchable by user and date will be added in Step 9."
        />
      );
    }
    if (route === '/link-check') {
      return (
        <StepPendingPanel
          title="Link check helper"
          stepLabel="Scheduled for Step 10"
          description="Selected-listing official link verification helper will be added in Step 10."
        />
      );
    }
    if (route === '/guide') {
      return (
        <StepPendingPanel
          title="Moderator guide"
          stepLabel="Documentation & final deliverables"
          description="The one-page moderator verification guide will be wired here alongside the README and sample CSV files."
        />
      );
    }

    return <DashboardPage />;
  };

  return <AdminLayout>{renderRoute()}</AdminLayout>;
};

export const AdminApp: React.FC = () => {
  return (
    <ErrorBoundary>
      <AdminAuthProvider>
        <AdminRouterProvider>
          <AdminProtectedContent />
        </AdminRouterProvider>
      </AdminAuthProvider>
    </ErrorBoundary>
  );
};

export default AdminApp;
