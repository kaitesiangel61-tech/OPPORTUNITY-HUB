import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { FIELD_LIMITS, isValidHttpsUrl } from '../../lib/validation';
import type { OrganizationWithContact } from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  createOrganizationAsAdmin,
  fetchAdminOrganizationsWithContacts,
  toggleOrganizationVerifiedAsAdmin,
  updateOrganizationAsAdmin,
  type AdminOrganizationInput,
} from '../lib/adminOrganizations';

const EMPTY_FORM: AdminOrganizationInput = {
  name: '',
  website: '',
  country: '',
  contactEmail: '',
  verified: false,
};

export const OrganizationsPage: React.FC = () => {
  const { firebaseUser, profile, isAdmin } = useAdminAuth();

  const [organizations, setOrganizations] = useState<OrganizationWithContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState<'all' | 'verified' | 'unverified'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrganizationWithContact | null>(null);
  const [formState, setFormState] = useState<AdminOrganizationInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyOrgId, setBusyOrgId] = useState<string | null>(null);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminOrganizationsWithContacts();
      setOrganizations(list);
    } catch {
      setError('Unable to load organizations right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  const filteredOrgs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return organizations.filter((org) => {
      if (verifiedFilter === 'verified' && !org.verified) return false;
      if (verifiedFilter === 'unverified' && org.verified) return false;
      if (!q) return true;
      const haystack = [
        org.name,
        org.country ?? '',
        org.website,
        org.contactEmail ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [organizations, searchTerm, verifiedFilter]);

  const verifiedCount = useMemo(
    () => organizations.filter((o) => o.verified).length,
    [organizations]
  );

  const getAdminName = () =>
    profile?.displayName ||
    firebaseUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    'Admin';

  const openCreateForm = () => {
    setError(null);
    setStatusMessage(null);
    setEditingOrg(null);
    setFormState(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditForm = (org: OrganizationWithContact) => {
    setError(null);
    setStatusMessage(null);
    setEditingOrg(org);
    setFormState({
      name: org.name,
      website: org.website,
      country: org.country ?? '',
      contactEmail: org.contactEmail ?? '',
      verified: org.verified,
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingOrg(null);
    setFormState(EMPTY_FORM);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAdmin) return;
    setError(null);
    setStatusMessage(null);
    setSaving(true);

    try {
      const adminName = getAdminName();
      if (editingOrg) {
        await updateOrganizationAsAdmin({
          existing: editingOrg,
          input: formState,
          adminUid: firebaseUser.uid,
          adminName,
        });
        setStatusMessage(`Updated organization "${formState.name.trim()}" and recorded audit log.`);
      } else {
        await createOrganizationAsAdmin({
          input: formState,
          adminUid: firebaseUser.uid,
          adminName,
        });
        setStatusMessage(`Added organization "${formState.name.trim()}" and recorded audit log.`);
      }
      closeForm();
      await loadOrganizations();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save organization.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVerified = async (org: OrganizationWithContact) => {
    if (!firebaseUser || !isAdmin) return;
    setError(null);
    setStatusMessage(null);
    setBusyOrgId(org.id);

    const nextVerified = !org.verified;
    try {
      await toggleOrganizationVerifiedAsAdmin({
        organization: org,
        nextVerified,
        adminUid: firebaseUser.uid,
        adminName: getAdminName(),
      });
      setOrganizations((prev) =>
        prev.map((item) =>
          item.id === org.id ? { ...item, verified: nextVerified } : item
        )
      );
      setStatusMessage(
        nextVerified
          ? `Marked "${org.name}" as verified.`
          : `Marked "${org.name}" as unverified.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update verification status.');
    } finally {
      setBusyOrgId(null);
    }
  };

  if (!isAdmin) {
    return (
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-6 space-y-2">
        <h1 className="text-xl font-bold m-0 text-[#3B2818]">Admin access required</h1>
        <p className="text-sm text-[#5C4028] m-0">
          Only administrators can add, edit, or verify organizations.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">Organizations</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Add, edit, and verify issuing organizations. Contact emails are stored in the staff-only subcollection and hidden from the public site.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add organization</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="Filter organizations"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="org-search" className="sr-only">
              Search organizations
            </label>
            <Search
              className="w-4 h-4 text-[#6E5038] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="org-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, country, or website..."
              className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by verification status"
            className="inline-flex items-center p-1 rounded-lg bg-[#EFE6D8] border border-[#5C4028]/18 self-start"
          >
            {(
              [
                { id: 'all', label: `All (${organizations.length})` },
                { id: 'verified', label: `Verified (${verifiedCount})` },
                {
                  id: 'unverified',
                  label: `Unverified (${organizations.length - verifiedCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={verifiedFilter === tab.id}
                onClick={() => setVerifiedFilter(tab.id)}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                  verifiedFilter === tab.id
                    ? 'bg-[#14402A] text-white'
                    : 'text-[#5C4028] hover:bg-[#FFFDF9]/80'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadOrganizations()}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] self-start sm:self-auto whitespace-nowrap"
        >
          Refresh
        </button>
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

      {/* Add / Edit Form Panel */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF9] border border-[#5C4028]/25 rounded-xl p-5 sm:p-6 space-y-4 shadow-sm"
          noValidate
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#5C4028]/14">
            <div>
              <h2 className="text-lg font-bold m-0 text-[#3B2818]">
                {editingOrg ? `Edit organization: ${editingOrg.name}` : 'Add new organization'}
              </h2>
              <p className="text-xs text-[#5C4028] m-0 mt-0.5">
                Public listings link to the organization name, website, country, and verification status. Contact email stays private to staff.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close organization form"
              onClick={closeForm}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#5C4028]/20 text-[#3B2818] hover:bg-[#EFE6D8]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="org-name" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Organization name <span className="text-red-700">*</span>
              </label>
              <input
                id="org-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.ORG_NAME_MAX}
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="e.g., Makerere University"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="org-website" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Official website (https://) <span className="text-red-700">*</span>
              </label>
              <input
                id="org-website"
                type="url"
                required
                maxLength={FIELD_LIMITS.ORG_WEBSITE_MAX}
                value={formState.website}
                onChange={(e) => setFormState({ ...formState, website: e.target.value })}
                placeholder="https://example.org"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="org-country" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Country
              </label>
              <input
                id="org-country"
                type="text"
                maxLength={FIELD_LIMITS.ORG_COUNTRY_MAX}
                value={formState.country}
                onChange={(e) => setFormState({ ...formState, country: e.target.value })}
                placeholder="e.g., Uganda or Global"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="org-contact-email" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Contact email (staff-only private record)
              </label>
              <input
                id="org-contact-email"
                type="email"
                maxLength={FIELD_LIMITS.ORG_CONTACT_EMAIL_MAX}
                value={formState.contactEmail}
                onChange={(e) => setFormState({ ...formState, contactEmail: e.target.value })}
                placeholder="opportunities@example.org"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
          </div>

          <label className="min-h-[44px] inline-flex items-center gap-2.5 text-sm font-semibold text-[#3B2818] cursor-pointer">
            <input
              type="checkbox"
              checked={formState.verified}
              onChange={(e) => setFormState({ ...formState, verified: e.target.checked })}
              className="w-4 h-4 accent-[#2E7D4F]"
            />
            <span>Mark organization as verified</span>
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
            >
              {saving
                ? 'Saving...'
                : editingOrg
                ? 'Save organization changes'
                : 'Create organization'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Organizations List */}
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5C4028]" role="status">
            Loading organizations...
          </div>
        ) : filteredOrgs.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Building2 className="w-8 h-8 text-[#8B5E34]/60 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold m-0 text-[#3B2818]">No organizations match your filter</p>
            <p className="text-xs text-[#5C4028] m-0">
              Add an organization or adjust your search query.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/14 bg-[#EFE6D8]/90 text-xs font-semibold text-[#5C4028]">
                  <th className="py-2.5 px-4">Organization &amp; Website</th>
                  <th className="py-2.5 px-3">Country</th>
                  <th className="py-2.5 px-3">Staff Contact Email</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrgs.map((org) => {
                  const safeWebsite = isValidHttpsUrl(org.website) ? org.website : null;
                  const isBusy = busyOrgId === org.id;

                  return (
                    <tr
                      key={org.id}
                      className="border-b border-[#5C4028]/12 last:border-0 hover:bg-[#EFE6D8]/50 align-top"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold m-0 text-[#3B2818]">{org.name}</p>
                        {safeWebsite ? (
                          <a
                            href={safeWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#2E7D4F] hover:text-[#14402A] hover:underline mt-0.5 break-all"
                          >
                            <span>{safeWebsite}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-[#6E5038]">{org.website || '—'}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#3B2818]">{org.country || '—'}</td>
                      <td className="py-3 px-3 text-xs">
                        {org.contactEmail ? (
                          <span className="inline-flex items-center gap-1.5 text-[#3B2818]">
                            <Mail className="w-3.5 h-3.5 text-[#6E5038] shrink-0" aria-hidden="true" />
                            <span>{org.contactEmail}</span>
                          </span>
                        ) : (
                          <span className="text-[#6E5038]">Not set</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                        {org.verified ? (
                          <span className="inline-flex items-center gap-1 text-[#2E7D4F]">
                            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="text-[#6E5038]">Unverified</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleVerified(org)}
                            className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold border whitespace-nowrap disabled:opacity-50 ${
                              org.verified
                                ? 'border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] hover:bg-[#EFE6D8]'
                                : 'border-[#2E7D4F] bg-[#2E7D4F] text-white hover:bg-[#14402A]'
                            }`}
                          >
                            {isBusy
                              ? 'Updating...'
                              : org.verified
                              ? 'Unverify'
                              : 'Mark verified'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(org)}
                            className="min-h-[38px] px-3 py-1 rounded-md border border-[#5C4028]/25 bg-[#FFFDF9] text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        </div>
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
