import React from 'react';
import { ShieldAlert, LogOut } from 'lucide-react';
import { SeedlingLogo } from '../../components/SeedlingLogo';
import { UserAvatar } from '../../components/UserAvatar';
import { useAdminAuth } from '../context/AdminAuthContext';

export const NotAuthorizedView: React.FC = () => {
  const { firebaseUser, profile, role, signOut } = useAdminAuth();

  const displayName =
    profile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'User';

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#3B2818] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/18 flex items-center justify-center shrink-0">
            <SeedlingLogo className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold m-0 text-[#3B2818]">Opportunity Hub Admin</p>
            <p className="text-xs text-[#5C4028] m-0">Access restricted</p>
          </div>
        </div>

        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-red-950 m-0">Not authorized</h1>
            <p className="text-sm text-red-900 m-0">
              Your account does not have moderator or admin permissions to open Opportunity Hub Admin. Ask an administrator to update your role if you are part of the platform team.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/15 flex items-center gap-3">
          <UserAvatar name={displayName} photoUrl={firebaseUser?.photoURL} size="md" />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate m-0 text-[#3B2818]">{displayName}</p>
            {firebaseUser?.email && (
              <p className="text-xs text-[#5C4028] truncate m-0">{firebaseUser.email}</p>
            )}
            <p className="text-xs text-[#5C4028] m-0 mt-0.5">
              Current role: <span className="font-semibold capitalize">{role}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#3B2818] text-[#FAF5EE] text-sm font-semibold hover:bg-[#5C4028] transition-colors inline-flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
};
