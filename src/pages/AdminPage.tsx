import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, ExternalLink, ShieldCheck } from 'lucide-react';
import { seedPresentationSampleRecords } from '../admin/lib/sampleRecords';
import { useAuth } from '../context/AuthContext';
import {
  createOrganizationAsAdmin,
  fetchAllOrganizations,
  fetchAllUsers,
  toggleOrganizationVerified,
  updateUserRoleAsAdmin,
} from '../lib/admin';
import { useRouter } from '../lib/router';
import { FIELD_LIMITS, isValidHttpsUrl } from '../lib/validation';
import type { Organization, UserProfile, UserRole } from '../types/models';

const ALL_ROLES: UserRole[] = ['visitor', 'contributor', 'moderator', 'admin'];

export const AdminPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { navigate } = useRouter();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>({});

  const [orgName, setOrgName] = useState('');
  const [orgWebsite, setOrgWebsite] = useState('');
  const [orgVerified, setOrgVerified] = useState(true);

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userList, orgList] = await Promise.all([fetchAllUsers(), fetchAllOrganizations()]);
      setUsers(userList);
      setOrgs(orgList);
      const drafts: Record<string, UserRole> = {};
      userList.forEach((u) => {
        drafts[u.uid] = u.role;
      });
      setRoleDrafts(drafts);
    } catch {
      setError('Unable to load admin data right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.displayName} ${u.email ?? ''} ${u.uid} ${u.role}`.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const handleSaveRole = async (targetUser: UserProfile) => {
    if (!firebaseUser) return;
    const nextRole = roleDrafts[targetUser.uid] ?? targetUser.role;
    if (nextRole === targetUser.role) return;

    if (targetUser.uid === firebaseUser.uid && nextRole !== 'admin') {
      setError('For safety, you cannot demote your own admin role from this screen.');
      setRoleDrafts((prev) => ({ ...prev, [targetUser.uid]: targetUser.role }));
      return;
    }

    setBusyKey(`role-${targetUser.uid}`);
    setError(null);
    setStatusMessage(null);
    try {
      await updateUserRoleAsAdmin(targetUser.uid, nextRole, firebaseUser.uid);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u))
      );
      setStatusMessage(`Updated ${targetUser.displayName} to role "${nextRole}".`);
    } catch {
      setError('Could not update user role.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError(null);
    setStatusMessage(null);

    const cleanName = orgName.trim();
    const cleanWebsite = orgWebsite.trim();

    if (cleanName.length < FIELD_LIMITS.ORG_NAME_MIN || cleanName.length > FIELD_LIMITS.ORG_NAME_MAX) {
      setError(
        `Organization name must be between ${FIELD_LIMITS.ORG_NAME_MIN} and ${FIELD_LIMITS.ORG_NAME_MAX} characters.`
      );
      return;
    }
    if (!isValidHttpsUrl(cleanWebsite) || cleanWebsite.length > FIELD_LIMITS.ORG_WEBSITE_MAX) {
      setError('Website must start with https:// and be valid.');
      return;
    }

    setBusyKey('create-org');
    try {
      await createOrganizationAsAdmin(firebaseUser.uid, cleanName, cleanWebsite, orgVerified);
      setOrgName('');
      setOrgWebsite('');
      setOrgVerified(true);
      setStatusMessage(`Added organization "${cleanName}".`);
      await loadData();
    } catch {
      setError('Could not add organization.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleOrgVerified = async (org: Organization) => {
    if (!firebaseUser) return;
    setBusyKey(`org-${org.id}`);
    setError(null);
    setStatusMessage(null);
    try {
      await toggleOrganizationVerified(org, !org.verified, firebaseUser.uid);
      setOrgs((prev) =>
        prev.map((item) => (item.id === org.id ? { ...item, verified: !org.verified } : item))
      );
      setStatusMessage(
        `${!org.verified ? 'Verified' : 'Unverified'} organization "${org.name}".`
      );
    } catch {
      setError('Could not update organization verification.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleLoadSampleRecords = async () => {
    if (!firebaseUser || seeding) return;
    setSeeding(true);
    setError(null);
    setStatusMessage(null);
    try {
      const result = await seedPresentationSampleRecords({
        adminUid: firebaseUser.uid,
        adminName: profile?.displayName || firebaseUser.email || 'Admin',
      });
      if (result.createdOrgs === 0 && result.createdOpps === 0) {
        setStatusMessage(
          'All presentation sample organizations and opportunities are already loaded in Firestore.'
        );
      } else {
        setStatusMessage(
          `Loaded ${result.createdOrgs} verified organization(s) and ${result.createdOpps} sample opportunity record(s) (8 published across all categories + 2 pending items in Review Queue).`
        );
      }
      await loadData();
    } catch {
      setError('Could not load sample records. Please verify your admin session and try again.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-[#3B2818]">Admin management</h1>
          <p className="text-sm text-[#5C4028] m-0">
            Assign user roles, verify official organizations, or load presentation sample records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <a
            href="/admin.html"
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] inline-flex items-center whitespace-nowrap"
          >
            Open Admin Console
          </a>
          <button
            type="button"
            onClick={() => navigate('/moderation')}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8]"
          >
            Open Moderation Queue
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-[#5C4028]" role="status">
          Loading users and organizations...
        </div>
      ) : (
        <>
          {/* Section 0: Presentation Sample Records */}
          <section
            aria-labelledby="admin-sample-records-heading"
            className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] border border-[#2E7D4F]/20 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5 text-[#2E7D4F]" aria-hidden="true" />
              </div>
              <div>
                <h2 id="admin-sample-records-heading" className="text-lg font-bold m-0 text-[#3B2818]">
                  Presentation Sample Records
                </h2>
                <p className="text-sm text-[#5C4028] m-0 mt-1">
                  Load 5 verified organizations and 10 sample opportunities (8 published across Education, Work, and Internships plus 2 pending moderation items) for presenting your project.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLoadSampleRecords}
              disabled={seeding}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {seeding ? 'Loading sample records...' : 'Load sample records'}
            </button>
          </section>

          {/* Section 1: User Role Management */}
          <section
            aria-labelledby="users-heading"
            className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 id="users-heading" className="text-xl font-bold text-[#3B2818]">
                User roles ({users.length})
              </h2>
              <div className="w-full sm:w-72">
                <label htmlFor="admin-user-search" className="sr-only">
                  Search users
                </label>
                <input
                  id="admin-user-search"
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter by name, email, or UID..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
                />
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="text-sm text-[#5C4028] m-0">No matching users found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#5C4028]/18 bg-[#EFE6D8]">
                      <th className="py-3 px-3 font-semibold">User</th>
                      <th className="py-3 px-3 font-semibold">UID</th>
                      <th className="py-3 px-3 font-semibold">Role</th>
                      <th className="py-3 px-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const draftRole = roleDrafts[u.uid] ?? u.role;
                      const changed = draftRole !== u.role;
                      const isBusy = busyKey === `role-${u.uid}`;

                      return (
                        <tr key={u.uid} className="border-b border-[#5C4028]/10 last:border-b-0">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-[#3B2818]">{u.displayName}</div>
                            {u.email && (
                              <div className="text-xs text-[#5C4028]">{u.email}</div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs">{u.uid}</td>
                          <td className="py-3 px-3">
                            <label htmlFor={`role-select-${u.uid}`} className="sr-only">
                              Role for {u.displayName}
                            </label>
                            <select
                              id={`role-select-${u.uid}`}
                              value={draftRole}
                              onChange={(e) =>
                                setRoleDrafts((prev) => ({
                                  ...prev,
                                  [u.uid]: e.target.value as UserRole,
                                }))
                              }
                              className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
                            >
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              disabled={!changed || isBusy}
                              onClick={() => handleSaveRole(u)}
                              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-45"
                            >
                              {isBusy ? 'Saving...' : 'Update role'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Section 2: Organizations Verification */}
          <section
            aria-labelledby="orgs-heading"
            className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-5 sm:p-6 shadow-sm space-y-6"
          >
            <div>
              <h2 id="orgs-heading" className="text-xl font-bold mb-1 text-[#3B2818]">
                Organizations ({orgs.length})
              </h2>
              <p className="text-sm text-[#5C4028] m-0">
                Add organizations and mark official sources as verified.
              </p>
            </div>

            <form
              onSubmit={handleCreateOrg}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 rounded-xl bg-[#EFE6D8] border border-[#5C4028]/15"
            >
              <div className="sm:col-span-1">
                <label htmlFor="new-org-name" className="block text-sm font-semibold mb-1">
                  Organization name
                </label>
                <input
                  id="new-org-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.ORG_NAME_MAX}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g., Makerere University"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="new-org-website" className="block text-sm font-semibold mb-1">
                  Official website (https://)
                </label>
                <input
                  id="new-org-website"
                  type="url"
                  required
                  maxLength={FIELD_LIMITS.ORG_WEBSITE_MAX}
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                  placeholder="https://www.mak.ac.ug"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={orgVerified}
                    onChange={(e) => setOrgVerified(e.target.checked)}
                    className="w-4 h-4 accent-[#2E7D4F]"
                  />
                  <span>Verified</span>
                </label>
                <button
                  type="submit"
                  disabled={busyKey === 'create-org'}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
                >
                  {busyKey === 'create-org' ? 'Adding...' : 'Add organization'}
                </button>
              </div>
            </form>

            {orgs.length === 0 ? (
              <p className="text-sm text-[#5C4028] m-0">No organizations recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#5C4028]/12">
                {orgs.map((org) => {
                  const isBusy = busyKey === `org-${org.id}`;
                  return (
                    <div
                      key={org.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold flex items-center gap-2 text-[#3B2818]">
                          <span>{org.name}</span>
                          {org.verified && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E7D4F]">
                              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                              Verified
                            </span>
                          )}
                        </div>
                        <a
                          href={org.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#2E7D4F] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{org.website}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleOrgVerified(org)}
                        className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                          org.verified
                            ? 'border-[#5C4028]/25 text-[#3B2818] hover:bg-[#EFE6D8]'
                            : 'bg-[#2E7D4F] text-white border-[#2E7D4F] hover:bg-[#14402A]'
                        }`}
                      >
                        {isBusy
                          ? 'Updating...'
                          : org.verified
                            ? 'Unverify'
                            : 'Mark verified'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
