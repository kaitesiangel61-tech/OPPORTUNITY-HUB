import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  ClipboardList,
  FilePlus2,
  FileSpreadsheet,
  Globe,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { SeedlingLogo } from '../../components/SeedlingLogo';
import { UserAvatar } from '../../components/UserAvatar';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useAdminRouter } from '../lib/adminRouter';

interface NavItem {
  path: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/add', label: 'Add opportunity', icon: FilePlus2 },
  { path: '/import', label: 'Bulk import (CSV)', icon: FileSpreadsheet },
  { path: '/review', label: 'Review queue', icon: ListChecks },
  { path: '/opportunities', label: 'All opportunities', icon: ClipboardList },
  { path: '/link-check', label: 'Link check helper', icon: Globe },
  { path: '/organizations', label: 'Organizations', icon: Building2, adminOnly: true },
  { path: '/users', label: 'Users & roles', icon: Users, adminOnly: true },
  { path: '/audit', label: 'Audit log', icon: History },
  { path: '/guide', label: 'Moderator guide', icon: BookOpen },
];

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, profile, role, isAdmin, signOut } = useAdminAuth();
  const { route, navigate, hrefFor } = useAdminRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const currentItem =
    NAV_ITEMS.find((item) => item.path === route) ?? NAV_ITEMS[0];

  const displayName =
    profile?.displayName || firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'Staff';

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#3B2818] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#3B2818] text-[#FAF5EE] border-r border-[#5C4028]">
        <div className="px-5 py-4 border-b border-[#EAE0D0]/15 flex items-center gap-2.5">
          <SeedlingLogo className="w-7 h-7 shrink-0" />
          <div className="min-w-0">
            <span className="font-heading text-base font-bold tracking-tight block leading-tight whitespace-nowrap text-[#FAF5EE]">
              Opportunity Hub
            </span>
            <span className="text-xs text-[#E8DAC6] block">Admin console</span>
          </div>
        </div>

        <nav aria-label="Admin sections" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.path;
            return (
              <a
                key={item.path}
                href={hrefFor(item.path)}
                onClick={(e) => handleNavClick(e, item.path)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#2E7D4F] text-white'
                    : 'text-[#FAF5EE]/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EAE0D0]/15 text-xs text-[#E8DAC6] space-y-1">
          <p className="m-0 font-semibold text-[#FAF5EE] capitalize">Role: {role}</p>
          <p className="m-0">Private operations workspace</p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="bg-[#FFFDF9] border-b border-[#5C4028]/18 sticky top-0 z-20">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open admin navigation"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#5C4028]/25 text-[#3B2818] hover:bg-[#EFE6D8]"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>

              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-[#6E5038] hidden sm:inline whitespace-nowrap">
                  Opportunity Hub Admin
                </span>
                <span className="text-[#6E5038]/50 hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-[#3B2818] truncate">
                  {currentItem.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar
                  name={displayName}
                  photoUrl={firebaseUser?.photoURL}
                  size="sm"
                  className="border-[#5C4028]/25"
                />
                <div className="hidden sm:block text-right leading-tight">
                  <p className="text-sm font-semibold text-[#3B2818] m-0 max-w-[160px] truncate">
                    {displayName}
                  </p>
                  <p className="text-xs text-[#6E5038] m-0 capitalize">{role}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile admin navigation"
              className="lg:hidden border-t border-[#5C4028]/20 bg-[#3B2818] text-[#FAF5EE] px-4 py-3 space-y-1"
            >
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.path;
                return (
                  <a
                    key={item.path}
                    href={hrefFor(item.path)}
                    onClick={(e) => handleNavClick(e, item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2.5 ${
                      active ? 'bg-[#2E7D4F] text-white' : 'text-[#FAF5EE]/90 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          )}
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
};
