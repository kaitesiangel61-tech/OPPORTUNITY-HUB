import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Search,
  Users,
} from 'lucide-react';
import { FIELD_LIMITS } from '../../lib/validation';
import type { UserProfile, UserRole } from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  ALLOWED_USER_ROLES,
  fetchAllUsersForAdmin,
  updateUserRoleAsAdmin,
} from '../lib/adminUsers';

function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'visitor':
      return 'Visitor';
    case 'contributor':
      return 'Contributor';
    case 'moderator':
      return 'Moderator';
    case 'admin':
      return 'Admin';
  }
}

export const UsersRolesPage: React.FC = () => {
  const { firebaseUser, profile, isAdmin } = useAdminAuth();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const [draftRoles, setDraftRoles] = useState<Record<string, UserRole>>({});
  const [changeReasons, setChangeReasons] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAllUsersForAdmin();
      setUsers(list);
      const initialDrafts: Record<string, UserRole> = {};
      for (const u of list) {
        initialDrafts[u.uid] = u.role;
      }
      setDraftRoles(initialDrafts);
    } catch {
      setError('Unable to load user directory right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const roleCounts = useMemo(() => {
    const counts: Record<UserRole, number> = {
      visitor: 0,
      contributor: 0,
      moderator: 0,
      admin: 0,
    };
    for (const u of users) {
      if (u.role in counts) {
        counts[u.role] += 1;
      }
    }
    return counts;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      const haystack = [u.displayName, u.email ?? '', u.uid, u.role]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [users, searchTerm, roleFilter]);

  const handleApplyRoleChange = async (targetUser: UserProfile) => {
    if (!firebaseUser || !isAdmin) return;
    setError(null);
    setStatusMessage(null);

    if (targetUser.uid === firebaseUser.uid) {
      setError('You cannot change your own role.');
      return;
    }

    const nextRole = draftRoles[targetUser.uid] ?? targetUser.role;
    if (nextRole === targetUser.role) return;

    setBusyUid(targetUser.uid);
    try {
      const adminName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Admin';

      await updateUserRoleAsAdmin({
        targetUser,
        nextRole,
        adminUid: firebaseUser.uid,
        adminName,
        reason: changeReasons[targetUser.uid] ?? '',
      });

      setUsers((prev) =>
        prev.map((item) =>
          item.uid === targetUser.uid ? { ...item, role: nextRole } : item
        )
      );
      setChangeReasons((prev) => ({ ...prev, [targetUser.uid]: '' }));
      const label = targetUser.displayName || targetUser.email || targetUser.uid;
      setStatusMessage(
        `Updated role for ${label} from ${formatRoleLabel(targetUser.role)} to ${formatRoleLabel(nextRole)} and recorded audit log.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update user role.');
      setDraftRoles((prev) => ({ ...prev, [targetUser.uid]: targetUser.role }));
    } finally {
      setBusyUid(null);
    }
  };

  if (!isAdmin) {
    return (
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-6 space-y-2">
        <h1 className="text-xl font-bold m-0 text-[#3B2818]">Admin access required</h1>
        <p className="text-sm text-[#5C4028] m-0">
          Only administrators can list users and assign platform roles.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Users and roles</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Assign roles across the platform team and community accounts. Administrators cannot change their own role.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadUsers()}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] self-start sm:self-auto whitespace-nowrap"
        >
          Refresh
        </button>
      </div>

      {/* Role Totals */}
      <section aria-label="Role counts" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-[#5C4028] m-0">Admins</p>
          <p className="text-2xl font-bold tabular-nums text-[#3B2818] mt-1 mb-0">{roleCounts.admin}</p>
        </div>
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-[#5C4028] m-0">Moderators</p>
          <p className="text-2xl font-bold tabular-nums text-[#2E7D4F] mt-1 mb-0">
            {roleCounts.moderator}
          </p>
        </div>
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-[#5C4028] m-0">Contributors</p>
          <p className="text-2xl font-bold tabular-nums text-[#3B2818] mt-1 mb-0">{roleCounts.contributor}</p>
        </div>
        <div className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-[#5C4028] m-0">Visitors</p>
          <p className="text-2xl font-bold tabular-nums text-[#3B2818] mt-1 mb-0">{roleCounts.visitor}</p>
        </div>
      </section>

      {/* Search & Filter */}
      <section
        aria-label="Search and filter users"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="relative flex-1 max-w-md">
          <label htmlFor="users-search" className="sr-only">
            Search users
          </label>
          <Search
            className="w-4 h-4 text-[#6E5038] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="users-search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, email, or UID..."
            className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
          />
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="users-role-filter" className="sr-only">
            Filter by role
          </label>
          <select
            id="users-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
          >
            <option value="all">All roles ({users.length})</option>
            <option value="admin">Admin ({roleCounts.admin})</option>
            <option value="moderator">Moderator ({roleCounts.moderator})</option>
            <option value="contributor">Contributor ({roleCounts.contributor})</option>
            <option value="visitor">Visitor ({roleCounts.visitor})</option>
          </select>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#EFE6D8] border border-[#5FAE6E]/60 text-sm text-[#3B2818] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Users Table */}
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5C4028]" role="status">
            Loading users...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-[#8B5E34]/60 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold m-0 text-[#3B2818]">No matching users found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/14 bg-[#EFE6D8]/90 text-xs font-semibold text-[#5C4028]">
                  <th className="py-2.5 px-4">User</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Current Role</th>
                  <th className="py-2.5 px-3">Created</th>
                  <th className="py-2.5 px-4">Change Role &amp; Audit Note</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSelf = u.uid === firebaseUser?.uid;
                  const draftRole = draftRoles[u.uid] ?? u.role;
                  const hasChanged = draftRole !== u.role;
                  const isBusy = busyUid === u.uid;

                  return (
                    <tr
                      key={u.uid}
                      className="border-b border-[#5C4028]/12 last:border-0 hover:bg-[#EFE6D8]/50 align-top"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold m-0 text-[#3B2818]">
                          {u.displayName || 'Unnamed user'}
                          {isSelf && (
                            <span className="ml-2 text-xs font-semibold text-[#2E7D4F]">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-xs text-[#6E5038] m-0 mt-0.5 break-all">
                          {u.uid}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#3B2818]">
                        {u.email || <span className="text-[#6E5038]">—</span>}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            u.role === 'admin' || u.role === 'moderator'
                              ? 'text-[#2E7D4F]'
                              : 'text-[#5C4028]'
                          }
                        >
                          {formatRoleLabel(u.role)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums whitespace-nowrap text-[#5C4028]">
                        {u.createdAt?.toDate
                          ? u.createdAt.toDate().toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="py-3 px-4">
                        {isSelf ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5038] py-2">
                            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Cannot change your own role</span>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <label htmlFor={`role-select-${u.uid}`} className="sr-only">
                              Role for {u.displayName || u.uid}
                            </label>
                            <select
                              id={`role-select-${u.uid}`}
                              disabled={isBusy}
                              value={draftRole}
                              onChange={(e) =>
                                setDraftRoles((prev) => ({
                                  ...prev,
                                  [u.uid]: e.target.value as UserRole,
                                }))
                              }
                              className="min-h-[38px] px-2.5 py-1 rounded-md border border-[#5C4028]/25 bg-white text-xs font-semibold text-[#3B2818]"
                            >
                              {ALLOWED_USER_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {formatRoleLabel(r)}
                                </option>
                              ))}
                            </select>

                            {hasChanged && (
                              <>
                                <label htmlFor={`role-reason-${u.uid}`} className="sr-only">
                                  Reason for role change
                                </label>
                                <input
                                  id={`role-reason-${u.uid}`}
                                  type="text"
                                  maxLength={FIELD_LIMITS.REASON_MAX}
                                  value={changeReasons[u.uid] ?? ''}
                                  onChange={(e) =>
                                    setChangeReasons((prev) => ({
                                      ...prev,
                                      [u.uid]: e.target.value,
                                    }))
                                  }
                                  placeholder="Optional reason..."
                                  className="min-h-[38px] px-2.5 py-1 rounded-md border border-[#5C4028]/25 bg-white text-xs text-[#3B2818] sm:w-44"
                                />
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleApplyRoleChange(u)}
                                  className="min-h-[38px] px-3 py-1 rounded-md bg-[#2E7D4F] text-white text-xs font-semibold hover:bg-[#14402A] disabled:opacity-50 whitespace-nowrap"
                                >
                                  {isBusy ? 'Saving...' : 'Save role'}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
