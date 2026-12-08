import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Search,
  X,
} from 'lucide-react';
import {
  formatDeadline,
  formatOpportunityType,
  isDeadlineExpired,
  remoteModeToIsRemote,
  resolveRemoteMode,
} from '../../lib/opportunities';
import { detectFeeWarnings, FIELD_LIMITS, isValidHttpsUrl } from '../../lib/validation';
import type {
  Opportunity,
  OpportunityStatus,
  OpportunityType,
  Organization,
} from '../../types/models';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  editOpportunityAsStaff,
  fetchAdminOrganizations,
  fetchAllOpportunitiesForStaff,
  markOpportunityExpiredAsStaff,
  removeOpportunityAsStaff,
  type StaffOpportunityEditInput,
} from '../lib/adminOpportunities';

function timestampToIsoDate(ts: Opportunity['deadline'] | undefined): string {
  if (!ts) return '';
  const d = ts.toDate();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const AllOpportunitiesPage: React.FC = () => {
  const { firebaseUser, profile, isAdmin } = useAdminAuth();

  const [items, setItems] = useState<Opportunity[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OpportunityStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | OpportunityType>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');

  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [editForm, setEditForm] = useState<StaffOpportunityEditInput | null>(null);
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [removingOpp, setRemovingOpp] = useState<Opportunity | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removingBusy, setRemovingBusy] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [opps, orgs] = await Promise.all([
        fetchAllOpportunitiesForStaff(),
        fetchAdminOrganizations(),
      ]);
      opps.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      setItems(opps);
      setOrganizations(orgs);
    } catch {
      setError('Unable to load opportunities right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const countryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.country.trim()) set.add(item.country.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const orgNameOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.organizationName.trim()) set.add(item.organizationName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const tokens = searchTerm
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (countryFilter !== 'all' && item.country.trim() !== countryFilter) return false;
      if (orgFilter !== 'all' && item.organizationName.trim() !== orgFilter) return false;
      if (tokens.length === 0) return true;

      const haystack = [
        item.id,
        item.title,
        item.organizationName,
        item.location,
        item.country,
        item.summary,
        item.source?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [items, searchTerm, statusFilter, typeFilter, countryFilter, orgFilter]);

  const openEditModal = (opp: Opportunity) => {
    setError(null);
    setStatusMessage(null);
    setEditingOpp(opp);
    setEditNote('');
    setEditForm({
      title: opp.title,
      organizationId: opp.organizationId ?? null,
      organizationName: opp.organizationName ?? '',
      type: opp.type,
      location: opp.location,
      country: opp.country,
      isRemote: opp.isRemote,
      remoteMode: resolveRemoteMode(opp),
      deadlineDate: timestampToIsoDate(opp.deadline),
      eligibility: opp.eligibility,
      summary: opp.summary,
      officialLink: opp.officialLink,
      videoUrl: opp.videoUrl,
      source: {
        name: opp.source?.name ?? '',
        url: opp.source?.url ?? '',
        dateChecked: opp.source?.dateChecked ?? '',
      },
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !editingOpp || !editForm) return;
    setError(null);
    setStatusMessage(null);
    setSavingEdit(true);

    try {
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      await editOpportunityAsStaff({
        opportunity: editingOpp,
        edits: editForm,
        staffUid: firebaseUser.uid,
        staffName,
        editNote,
      });

      const wasPublished = editingOpp.status === 'published';
      const savedTitle = editForm.title.trim();
      setEditingOpp(null);
      setEditForm(null);
      await loadData();
      setStatusMessage(
        wasPublished
          ? `Saved changes to "${savedTitle}" and recorded the edit in the audit log.`
          : `Saved changes to "${savedTitle}".`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleMarkExpired = async (opp: Opportunity) => {
    if (!firebaseUser) return;
    setError(null);
    setStatusMessage(null);
    setBusyId(opp.id);

    try {
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      await markOpportunityExpiredAsStaff({
        opportunity: opp,
        staffUid: firebaseUser.uid,
        staffName,
      });

      setItems((prev) =>
        prev.map((item) => (item.id === opp.id ? { ...item, status: 'expired' } : item))
      );
      setStatusMessage(`Marked "${opp.title}" as expired and logged the action.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not mark listing as expired.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !removingOpp) return;
    setError(null);
    setStatusMessage(null);

    if (removeReason.trim().length < FIELD_LIMITS.REASON_MIN) {
      setError(
        `Please enter a removal reason of at least ${FIELD_LIMITS.REASON_MIN} characters.`
      );
      return;
    }

    setRemovingBusy(true);
    try {
      const staffName =
        profile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Staff';

      await removeOpportunityAsStaff({
        opportunity: removingOpp,
        reason: removeReason,
        staffUid: firebaseUser.uid,
        staffName,
      });

      const removedTitle = removingOpp.title;
      setItems((prev) =>
        prev.map((item) =>
          item.id === removingOpp.id
            ? { ...item, status: 'removed', rejectionReason: removeReason.trim() }
            : item
        )
      );
      setRemovingOpp(null);
      setRemoveReason('');
      setStatusMessage(
        `Removed "${removedTitle}" from public view (kept in records with audit log entry).`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not remove listing.');
    } finally {
      setRemovingBusy(false);
    }
  };

  const editFeeHits = useMemo(() => {
    if (!editForm) return [];
    return detectFeeWarnings({
      title: editForm.title,
      summary: editForm.summary,
      eligibility: editForm.eligibility,
    });
  }, [editForm]);

  const hasActiveFilters =
    Boolean(searchTerm) ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    countryFilter !== 'all' ||
    orgFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[#3B2818]">All opportunities</h1>
          <p className="text-sm text-[#5C4028] m-0 mt-1">
            Search, filter, edit listings, mark deadlines as expired, or remove published listings for the record.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadData()}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8] self-start sm:self-auto whitespace-nowrap"
        >
          Refresh
        </button>
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="Search and filter all opportunities"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <label htmlFor="all-opp-search" className="sr-only">
              Search opportunities
            </label>
            <Search
              className="w-4 h-4 text-[#6E5038] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="all-opp-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, org, location, or ID..."
              className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            />
          </div>

          <div>
            <label htmlFor="filter-status" className="sr-only">
              Filter by status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | OpportunityStatus)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="needs_changes">Needs changes</option>
              <option value="published">Published</option>
              <option value="expired">Expired</option>
              <option value="rejected">Rejected</option>
              <option value="removed">Removed</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="sr-only">
              Filter by type
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | OpportunityType)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            >
              <option value="all">All types</option>
              <option value="education">Education</option>
              <option value="work">Work</option>
              <option value="internships">Internships</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-country" className="sr-only">
              Filter by country
            </label>
            <select
              id="filter-country"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            >
              <option value="all">All countries</option>
              {countryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="sm:w-72">
            <label htmlFor="filter-org" className="sr-only">
              Filter by organization
            </label>
            <select
              id="filter-org"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            >
              <option value="all">All organizations</option>
              {orgNameOptions.map((orgName) => (
                <option key={orgName} value={orgName}>
                  {orgName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#5C4028] tabular-nums">
            <span>
              Showing {filteredItems.length} of {items.length} opportunities
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                  setTypeFilter('all');
                  setCountryFilter('all');
                  setOrgFilter('all');
                }}
                className="font-semibold text-[#2E7D4F] hover:text-[#14402A] underline"
              >
                Reset filters
              </button>
            )}
          </div>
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

      {/* Removal Reason Modal/Panel */}
      {removingOpp && (
        <form
          onSubmit={handleConfirmRemove}
          className="bg-red-50 border border-red-300 rounded-xl p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-red-950 m-0">
                Remove listing: {removingOpp.title}
              </h2>
              <p className="text-xs text-red-900 m-0 mt-0.5">
                Removed listings stay stored in Firestore for the audit record and are hidden from the public site.
              </p>
            </div>
            <button
              type="button"
              aria-label="Cancel removal"
              onClick={() => {
                setRemovingOpp(null);
                setRemoveReason('');
              }}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-red-900 hover:bg-red-100"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor="remove-reason-input" className="block text-xs font-semibold text-red-950 mb-1">
              Required removal reason <span className="text-red-700">*</span>
            </label>
            <input
              id="remove-reason-input"
              type="text"
              required
              maxLength={FIELD_LIMITS.REASON_MAX}
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              placeholder="Explain why this published listing is being removed..."
              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-red-300 bg-white text-sm text-[#3B2818]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={removingBusy}
              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-red-800 text-white text-xs font-semibold hover:bg-red-900 disabled:opacity-60"
            >
              {removingBusy ? 'Removing...' : 'Confirm removal'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRemovingOpp(null);
                setRemoveReason('');
              }}
              className="min-h-[40px] px-4 py-1.5 rounded-lg border border-red-300 bg-white text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Edit Listing Form Panel */}
      {editingOpp && editForm && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-[#FFFDF9] border border-[#5C4028]/25 rounded-xl p-5 sm:p-6 space-y-4 shadow-sm"
          noValidate
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#5C4028]/14">
            <div>
              <p className="text-xs font-semibold text-[#2E7D4F] m-0">
                Editing listing ({editingOpp.status.replace('_', ' ')})
              </p>
              <h2 className="text-lg font-bold m-0 text-[#3B2818]">{editingOpp.title}</h2>
              {editingOpp.status === 'published' && (
                <p className="text-xs text-[#5C4028] m-0 mt-0.5">
                  Changes to a published listing are recorded in the audit log.
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Close edit panel"
              onClick={() => {
                setEditingOpp(null);
                setEditForm(null);
              }}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#5C4028]/20 text-[#3B2818] hover:bg-[#EFE6D8]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {editFeeHits.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Fee mention:</strong> Text mentions {editFeeHits.join(', ')}. Ensure any disclosed fee matches the official source.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="edit-title" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Title *
              </label>
              <input
                id="edit-title"
                type="text"
                maxLength={FIELD_LIMITS.OPP_TITLE_MAX}
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="edit-type" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Type *
              </label>
              <select
                id="edit-type"
                value={editForm.type}
                onChange={(e) =>
                  setEditForm({ ...editForm, type: e.target.value as OpportunityType })
                }
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 text-sm bg-white text-[#3B2818]"
              >
                <option value="education">Education</option>
                <option value="work">Work</option>
                <option value="internships">Internships</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="edit-org" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Organization directory link
              </label>
              <select
                id="edit-org"
                value={editForm.organizationId ?? ''}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = organizations.find((o) => o.id === id);
                  setEditForm({
                    ...editForm,
                    organizationId: id || null,
                    organizationName: found ? found.name : editForm.organizationName,
                  });
                }}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 text-sm bg-white text-[#3B2818]"
              >
                <option value="">— Custom / None —</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-org-name" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Organization name
              </label>
              <input
                id="edit-org-name"
                type="text"
                maxLength={FIELD_LIMITS.OPP_ORG_NAME_MAX}
                value={editForm.organizationName}
                onChange={(e) =>
                  setEditForm({ ...editForm, organizationName: e.target.value })
                }
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="edit-location" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Location *
              </label>
              <input
                id="edit-location"
                type="text"
                maxLength={FIELD_LIMITS.OPP_LOCATION_MAX}
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="edit-country" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Country *
              </label>
              <input
                id="edit-country"
                type="text"
                maxLength={FIELD_LIMITS.OPP_COUNTRY_MAX}
                value={editForm.country}
                onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="edit-deadline" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Deadline *
              </label>
              <input
                id="edit-deadline"
                type="date"
                value={editForm.deadlineDate}
                onChange={(e) => setEditForm({ ...editForm, deadlineDate: e.target.value })}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="edit-link" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Official link (https://) *
              </label>
              <input
                id="edit-link"
                type="url"
                maxLength={FIELD_LIMITS.OPP_LINK_MAX}
                value={editForm.officialLink}
                onChange={(e) => setEditForm({ ...editForm, officialLink: e.target.value })}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="edit-video" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Video URL (optional, YouTube)
              </label>
              <input
                id="edit-video"
                type="url"
                maxLength={FIELD_LIMITS.OPP_VIDEO_MAX}
                value={editForm.videoUrl}
                onChange={(e) => setEditForm({ ...editForm, videoUrl: e.target.value })}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#3B2818] mb-1.5">
              Remote participation *
            </span>
            <div
              role="group"
              aria-label="Remote participation"
              className="grid grid-cols-3 gap-1.5 max-w-md p-1 rounded-lg border border-[#5C4028]/20 bg-[#EFE6D8]"
            >
              {(
                [
                  { value: 'onsite', label: 'On-site' },
                  { value: 'remote', label: 'Remote' },
                  { value: 'both', label: 'Both' },
                ] as const
              ).map((opt) => {
                const active = editForm.remoteMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setEditForm({
                        ...editForm,
                        remoteMode: opt.value,
                        isRemote: remoteModeToIsRemote(opt.value),
                      })
                    }
                    className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#2E7D4F] text-white'
                        : 'text-[#3B2818] hover:bg-[#FFFDF9]/80'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="edit-summary" className="block text-xs font-semibold text-[#3B2818]">
                  Summary (max 400 chars) *
                </label>
                <span className="text-xs text-[#6E5038] tabular-nums">
                  {editForm.summary.length} / {FIELD_LIMITS.OPP_SUMMARY_MAX}
                </span>
              </div>
              <textarea
                id="edit-summary"
                rows={3}
                maxLength={FIELD_LIMITS.OPP_SUMMARY_MAX}
                value={editForm.summary}
                onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>

            <div>
              <label htmlFor="edit-eligibility" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Eligibility *
              </label>
              <textarea
                id="edit-eligibility"
                rows={3}
                maxLength={FIELD_LIMITS.OPP_ELIGIBILITY_MAX}
                value={editForm.eligibility}
                onChange={(e) => setEditForm({ ...editForm, eligibility: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 rounded-lg bg-[#EFE6D8] border border-[#5C4028]/15">
            <div>
              <label htmlFor="edit-src-name" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Source name {editingOpp.status === 'published' ? '*' : ''}
              </label>
              <input
                id="edit-src-name"
                type="text"
                maxLength={FIELD_LIMITS.SOURCE_NAME_MAX}
                value={editForm.source.name}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    source: { ...editForm.source, name: e.target.value },
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
            <div>
              <label htmlFor="edit-src-url" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Source URL
              </label>
              <input
                id="edit-src-url"
                type="url"
                maxLength={FIELD_LIMITS.SOURCE_URL_MAX}
                value={editForm.source.url}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    source: { ...editForm.source, url: e.target.value },
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
              />
            </div>
            <div>
              <label htmlFor="edit-src-date" className="block text-xs font-semibold text-[#3B2818] mb-1">
                Date checked {editingOpp.status === 'published' ? '*' : ''}
              </label>
              <input
                id="edit-src-date"
                type="date"
                value={editForm.source.dateChecked}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    source: { ...editForm.source, dateChecked: e.target.value },
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-note" className="block text-xs font-semibold text-[#3B2818] mb-1">
              Audit note (recorded in audit log for published edits)
            </label>
            <input
              id="edit-note"
              type="text"
              maxLength={FIELD_LIMITS.REASON_MAX}
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="Summary of changes made..."
              className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#5C4028]/25 bg-white text-sm text-[#3B2818]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={savingEdit}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
            >
              {savingEdit ? 'Saving changes...' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingOpp(null);
                setEditForm(null);
              }}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-sm font-semibold text-[#3B2818] hover:bg-[#EFE6D8]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Table of Opportunities */}
      <section className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5C4028]" role="status">
            Loading opportunities...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C4028]">
            No opportunities match your search and filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5C4028]/14 bg-[#EFE6D8]/90 text-xs font-semibold text-[#5C4028]">
                  <th className="py-2.5 px-4">Title &amp; Organization</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Country</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Deadline</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((opp) => {
                  const expiredDate = isDeadlineExpired(opp.deadline);
                  const canEdit =
                    isAdmin ||
                    ['pending', 'needs_changes', 'published', 'expired'].includes(
                      opp.status
                    );
                  const canExpire =
                    opp.status === 'published' ||
                    opp.status === 'pending' ||
                    opp.status === 'needs_changes';
                  const canRemove = opp.status === 'published';
                  const safeLink = isValidHttpsUrl(opp.officialLink)
                    ? opp.officialLink
                    : null;

                  return (
                    <tr
                      key={opp.id}
                      className="border-b border-[#5C4028]/12 last:border-0 hover:bg-[#EFE6D8]/50 align-top"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold m-0 text-[#3B2818]">{opp.title}</p>
                        <p className="text-xs text-[#5C4028] m-0 mt-0.5">
                          {opp.organizationName || 'No organization'} · {opp.location}
                        </p>
                        {opp.rejectionReason && (
                          <p className="text-xs text-[#6E5038] m-0 mt-1 italic">
                            Note: {opp.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap text-[#3B2818]">
                        {formatOpportunityType(opp.type)}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#3B2818]">{opp.country}</td>
                      <td className="py-3 px-3 text-xs font-semibold capitalize whitespace-nowrap">
                        <span
                          className={
                            opp.status === 'published'
                              ? 'text-[#2E7D4F]'
                              : opp.status === 'removed' || opp.status === 'rejected'
                              ? 'text-red-800'
                              : opp.status === 'needs_changes'
                              ? 'text-amber-800'
                              : 'text-[#5C4028]'
                          }
                        >
                          {opp.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3 text-xs text-right tabular-nums whitespace-nowrap ${
                          expiredDate ? 'text-red-800 font-semibold' : 'text-[#3B2818]'
                        }`}
                      >
                        {formatDeadline(opp.deadline)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {safeLink && (
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open official link"
                              className="min-h-[36px] px-2.5 py-1 rounded-md border border-[#5C4028]/25 bg-[#FFFDF9] text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Link</span>
                            </a>
                          )}

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(opp)}
                              className="min-h-[36px] px-2.5 py-1 rounded-md border border-[#5C4028]/25 bg-[#FFFDF9] text-xs font-semibold text-[#3B2818] hover:bg-[#EFE6D8] inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}

                          {canExpire && (
                            <button
                              type="button"
                              disabled={busyId === opp.id}
                              onClick={() => void handleMarkExpired(opp)}
                              className="min-h-[36px] px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Mark expired</span>
                            </button>
                          )}

                          {canRemove && (
                            <button
                              type="button"
                              onClick={() => {
                                setRemovingOpp(opp);
                                setRemoveReason('');
                                setError(null);
                              }}
                              className="min-h-[36px] px-2.5 py-1 rounded-md border border-red-300 bg-red-50 text-xs font-semibold text-red-900 hover:bg-red-100 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          )}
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
