import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface AdminRouterContextValue {
  route: string;
  basePath: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  hrefFor: (to: string) => string;
}

const AdminRouterContext = createContext<AdminRouterContextValue | null>(null);

function detectBasePath(): string {
  if (typeof window === 'undefined') return '';
  if (window.location.hostname.toLowerCase().startsWith('admin.')) {
    return '';
  }
  if (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    window.location.pathname === '/admin.html'
  ) {
    return '/admin';
  }
  return '';
}

function normalizeRoute(pathname: string, basePath: string): string {
  if (pathname === '/admin.html') return '/';
  if (basePath && pathname.startsWith(basePath)) {
    const stripped = pathname.slice(basePath.length);
    return stripped.startsWith('/') ? stripped : `/${stripped}`;
  }
  return pathname || '/';
}

export const AdminRouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [basePath] = useState<string>(() => detectBasePath());
  const [route, setRoute] = useState<string>(() =>
    normalizeRoute(window.location.pathname, detectBasePath())
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizeRoute(window.location.pathname, basePath));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [basePath]);

  const hrefFor = useCallback(
    (to: string) => {
      const clean = to.startsWith('/') ? to : `/${to}`;
      if (!basePath) return clean;
      return clean === '/' ? basePath : `${basePath}${clean}`;
    },
    [basePath]
  );

  const navigate = useCallback(
    (to: string, options?: { replace?: boolean }) => {
      const clean = to.startsWith('/') ? to : `/${to}`;
      const targetUrl = hrefFor(clean);
      if (options?.replace) {
        window.history.replaceState({}, '', targetUrl);
      } else {
        window.history.pushState({}, '', targetUrl);
      }
      setRoute(clean);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [hrefFor]
  );

  return (
    <AdminRouterContext.Provider value={{ route, basePath, navigate, hrefFor }}>
      {children}
    </AdminRouterContext.Provider>
  );
};

export function useAdminRouter(): AdminRouterContextValue {
  const ctx = useContext(AdminRouterContext);
  if (!ctx) {
    throw new Error('useAdminRouter must be used inside AdminRouterProvider');
  }
  return ctx;
}
