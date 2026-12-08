import React from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AdminLayout } from './components/AdminLayout';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { AdminRouterProvider, useAdminRouter } from './lib/adminRouter';
import { AdminLoginView } from './pages/AdminLoginView';
import { AllOpportunitiesPage } from './pages/AllOpportunitiesPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { BulkImportPage } from './pages/BulkImportPage';
import { DashboardPage } from './pages/DashboardPage';
import { LinkCheckHelperPage } from './pages/LinkCheckHelperPage';
import { ModeratorGuidePage } from './pages/ModeratorGuidePage';
import { NotAuthorizedView } from './pages/NotAuthorizedView';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { ReviewQueuePage } from './pages/ReviewQueuePage';
import { SingleEntryPage } from './pages/SingleEntryPage';
import { UsersRolesPage } from './pages/UsersRolesPage';

const AdminRoleRestrictedPanel: React.FC<{ title: string; description: string }> = ({
  title,
  description,
}) => (
  <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-6 space-y-2">
    <p className="text-xs font-semibold text-[#7A5230] m-0">Role restriction</p>
    <h1 className="text-2xl font-bold m-0 text-[#3B2818]">{title}</h1>
    <p className="text-sm text-[#5C4028] m-0 max-w-2xl">{description}</p>
  </section>
);

const AdminProtectedContent: React.FC = () => {
  const { firebaseUser, needsVerification, authLoading, isStaff, isAdmin } = useAdminAuth();
  const { route } = useAdminRouter();

  if (authLoading) {
    return (
      <div
        className="min-h-screen bg-[#F5EFE6] text-[#3B2818] flex items-center justify-center p-6 text-sm"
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
          <AdminRoleRestrictedPanel
            title="Admin access required"
            description="Only admins can manage organizations and verification status."
          />
        );
      }
      return <OrganizationsPage />;
    }
    if (route === '/users') {
      if (!isAdmin) {
        return (
          <AdminRoleRestrictedPanel
            title="Admin access required"
            description="Only admins can view users and manage staff roles."
          />
        );
      }
      return <UsersRolesPage />;
    }
    if (route === '/audit') {
      return <AuditLogPage />;
    }
    if (route === '/link-check') {
      return <LinkCheckHelperPage />;
    }
    if (route === '/guide') {
      return <ModeratorGuidePage />;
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
