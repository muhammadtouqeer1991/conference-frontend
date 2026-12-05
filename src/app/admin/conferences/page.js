"use client";

import { Fragment } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventDashboardShell from "@/components/EventDashboardShell";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import EventSetupForm from "@/components/EventSetupForm";
import DraftSetupForm from "@/components/DraftSetupForm";
import RegistrationPricing from "@/components/RegistrationPricing";
import { pricingLocalTime, pricingPayload } from "@/services/registration-pricing-input";
import { toEventApiDate } from "@/services/event-setup";
import { getApiError, getCurrentUser } from "@/services/auth";
import { hasTeamPermission } from "@/services/permissions";
import {
  archiveConference,
  archiveDelegateCategory,
  createCategory,
  createConference,
  createDelegateCategory,
  createVenue,
  getConference,
  getConferenceDelegateCategories,
  getConferenceOptions,
  getConferences,
  getOrganizations,
  updateDelegateCategory,
  updateConference,
} from "@/services/conferences";

const initialForm = {
  name: "",
  category_id: "",
  venue_id: "",
  description: "",
  status: "draft",
  timezone: "UTC",
  currency: "USD",
  capacity: "",
  starts_at: "",
  ends_at: "",
  registration_opens_at: "",
  registration_closes_at: "",
  requires_payment: true,
};

const initialDelegateCategoryForm = {
  name: "",
  description: "",
  fee: "0.00",
  early_enabled: false,
  early_fee: "",
  early_ends_at: "",
  late_enabled: false,
  late_fee: "",
  late_starts_at: "",
  capacity: "",
  is_active: true,
};

export default function ConferencesPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [user, setUser] = useState(null);
  const [conferences, setConferences] = useState([]);
  const [categories, setCategories] = useState([]);
  const [venues, setVenues] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(initialForm);
  const [categoryName, setCategoryName] = useState("");
  const [venueForm, setVenueForm] = useState({ name: "", city: "", country: "" });
  const [delegateCategoriesConference, setDelegateCategoriesConference] = useState(null);
  const [delegateCategories, setDelegateCategories] = useState([]);
  const [delegateCategoriesLoadError, setDelegateCategoriesLoadError] = useState("");
  const [delegateCategoryForm, setDelegateCategoryForm] = useState(initialDelegateCategoryForm);
  const [editingDelegateCategoryId, setEditingDelegateCategoryId] = useState("");
  const [isLoadingDelegateCategories, setIsLoadingDelegateCategories] = useState(false);
  const [isSavingDelegateCategory, setIsSavingDelegateCategory] = useState(false);
  const delegateCategoryRequestId = useRef(0);
  const [showForm, setShowForm] = useState(false);
  const [draftSetupId, setDraftSetupId] = useState("");
  const [draftSetupError, setDraftSetupError] = useState("");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showVenueForm, setShowVenueForm] = useState(false);
  const [openActionsId, setOpenActionsId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [organizationsLoaded, setOrganizationsLoaded] = useState(false);

  const canManage = Boolean(
    user?.roles?.includes("super-admin")
      || user?.permissions?.includes("conferences.manage")
      || user?.organizations?.find(
      (organization) => organization.id === organizationId
        && organization.permissions?.includes("conferences.manage"),
    ),
  );
  const canCreateDirectly = Boolean(user?.roles?.includes("super-admin"));

  const loadWorkspace = useCallback(async (id, filters = {}) => {
    if (!id) {
      setConferences([]);
      setCategories([]);
      setVenues([]);
      setPagination(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const { conferenceId, ...listFilters } = filters;
      const [conferencePage, options] = await Promise.all([
        conferenceId
          ? getConference(id, conferenceId).then((conference) => ({ data: [conference], meta: null }))
          : getConferences(id, { ...listFilters, per_page: 15 }),
        getConferenceOptions(id),
      ]);
      setConferences(conferencePage.data);
      setPagination(conferencePage.meta);
      setCategories(options.categories);
      setVenues(options.venues);
    } catch (requestError) {
      setConferences([]);
      setPagination(null);
      if (requestError.response?.status === 401) {
        router.replace("/login");
        return;
      }

      setError(filters.conferenceId && requestError.response?.status === 404
        ? "The requested event is unavailable. It may have been archived or you may no longer have access."
        : getApiError(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSaving(true);

    try {
      const conference = await createConference(organizationId, {
        ...form,
        category_id: form.category_id || null,
        venue_id: form.venue_id || null,
        capacity: form.capacity ? Number(form.capacity) : null,
        starts_at: toEventApiDate(form.starts_at),
        ends_at: toEventApiDate(form.ends_at),
        registration_opens_at: toEventApiDate(form.registration_opens_at),
        registration_closes_at: toEventApiDate(form.registration_closes_at),
      });
      setForm(initialForm);
      setShowForm(false);
      setNotice("Event saved. Next: add at least one active registration category and its fee below. Draft events stay private until you publish them.");
      await loadWorkspace(organizationId, { per_page: 15 });
      await handleToggleDelegateCategories(conference);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCategorySubmit(event) {
    event.preventDefault();
    setError("");

    try {
      const category = await createCategory(organizationId, { name: categoryName });
      setCategories((current) => [...current, category].sort((a, b) => a.name.localeCompare(b.name)));
      setCategoryName("");
      setShowCategoryForm(false);
      setNotice("Category created.");
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  async function handleVenueSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    try {
      const response = await createVenue(organizationId, venueForm);
      setVenues((current) => [...current, response].sort((a, b) => a.name.localeCompare(b.name)));
      setVenueForm({ name: "", city: "", country: "" });
      setShowVenueForm(false);
      setNotice("Venue created.");
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchive(conference) {
    if (!window.confirm(`Archive “${conference.name}”?`)) return;
    setError("");
    setNotice("");

    try {
      await archiveConference(organizationId, conference.id);
      setNotice("Conference archived.");
      await loadWorkspace(organizationId, {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  async function handlePublish(conference) {
    if (!window.confirm(`Publish "${conference.name}"? It will be visible publicly. Delegates can apply only when registration is open and an active category is available.`)) return;
    setError("");
    setNotice("");
    setIsSaving(true);
    try {
      const updated = await updateConference(organizationId, conference.id, { status: "published" });
      setConferences((current) => current.map((item) => item.id === updated.id ? updated : item));
      setDelegateCategoriesConference((current) => current?.id === updated.id ? updated : current);
      setNotice("Conference published.");
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePaymentPolicy(conference) {
      if (!window.confirm("Change payment requirement for NEW applications only? Existing attendees keep the policy they applied under.")) return;
      setIsSaving(true); setError(""); setNotice("");
      try {
        const updated = await updateConference(organizationId, conference.id, { requires_payment: !conference.requires_payment });
        setConferences((current) => current.map((item) => item.id === updated.id ? updated : item));
        setNotice("Payment requirement updated for new applications. Existing invoices and passes are unchanged.");
      } catch (failure) { setError(getApiError(failure)); }
      finally { setIsSaving(false); }
  }

  async function saveDraftSetup(conference, changes) {
    setIsSaving(true);
    setDraftSetupError("");
    setError("");
    setNotice("");
    try {
      const updated = Object.keys(changes).length
        ? await updateConference(organizationId, conference.id, changes)
        : conference;
      setConferences((current) => current.map((item) => item.id === updated.id ? updated : item));
      setDraftSetupId("");
      setNotice("Draft details saved. Next, add an active registration category and its fee. The event is still private.");
      await handleToggleDelegateCategories(updated);
    } catch (failure) {
      setDraftSetupError(getApiError(failure));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleDelegateCategories(conference) {
    if (delegateCategoriesConference?.id === conference.id) {
      delegateCategoryRequestId.current += 1;
      setDelegateCategoriesConference(null);
      setDelegateCategories([]);
      setDelegateCategoriesLoadError("");
      setIsLoadingDelegateCategories(false);
      setEditingDelegateCategoryId("");
      setDelegateCategoryForm(initialDelegateCategoryForm);
      return;
    }

    const requestId = delegateCategoryRequestId.current + 1;
    delegateCategoryRequestId.current = requestId;
    setDelegateCategoriesConference(conference);
    setDelegateCategories([]);
    setDelegateCategoriesLoadError("");
    setEditingDelegateCategoryId("");
    setDelegateCategoryForm(initialDelegateCategoryForm);
    setIsLoadingDelegateCategories(true);
    setError("");

    try {
      const response = await getConferenceDelegateCategories(organizationId, conference.id);
      if (delegateCategoryRequestId.current === requestId) {
        setDelegateCategories(response.data);
      }
    } catch (requestError) {
      if (delegateCategoryRequestId.current === requestId) {
        setDelegateCategoriesLoadError(getApiError(requestError));
      }
    } finally {
      if (delegateCategoryRequestId.current === requestId) {
        setIsLoadingDelegateCategories(false);
      }
    }
  }

  function startEditingDelegateCategory(category) {
    setEditingDelegateCategoryId(category.id);
    setDelegateCategoryForm({
      name: category.name,
      description: category.description || "",
      fee: ((category.fee_minor || 0) / 100).toFixed(2),
      early_enabled: category.early_fee_minor !== null,
      early_fee: category.early_fee_minor === null ? "" : (category.early_fee_minor / 100).toFixed(2),
      early_ends_at: pricingLocalTime(category.early_ends_at),
      early_ends_at_original: category.early_ends_at,
      late_enabled: category.late_fee_minor !== null,
      late_fee: category.late_fee_minor === null ? "" : (category.late_fee_minor / 100).toFixed(2),
      late_starts_at: pricingLocalTime(category.late_starts_at),
      late_starts_at_original: category.late_starts_at,
      capacity: category.capacity ?? "",
      is_active: category.is_active,
    });
  }

  async function handleDelegateCategorySubmit(event) {
    event.preventDefault();
    if (!delegateCategoriesConference) return;

    setError("");
    setNotice("");
    setIsSavingDelegateCategory(true);

    try {
      const details = {
        name: delegateCategoryForm.name.trim(),
        description: delegateCategoryForm.description.trim() || null,
        ...pricingPayload(delegateCategoryForm),
        capacity: delegateCategoryForm.capacity === "" ? null : Number(delegateCategoryForm.capacity),
        is_active: delegateCategoryForm.is_active,
      };

      const category = editingDelegateCategoryId
        ? await updateDelegateCategory(
          organizationId,
          delegateCategoriesConference.id,
          editingDelegateCategoryId,
          details,
        )
        : await createDelegateCategory(
          organizationId,
          delegateCategoriesConference.id,
          details,
        );

      setDelegateCategories((current) => {
        const updated = editingDelegateCategoryId
          ? current.map((item) => item.id === category.id ? category : item)
          : [...current, category];
        return updated.sort((first, second) => first.fee_minor - second.fee_minor || first.name.localeCompare(second.name));
      });
      setDelegateCategoryForm(initialDelegateCategoryForm);
      setEditingDelegateCategoryId("");
      setNotice(editingDelegateCategoryId ? "Delegate category updated." : delegateCategoriesConference.status === "draft"
        ? "Registration category created. Review the event, then publish it when ready."
        : "Delegate category created.");
    } catch (requestError) {
      setError(requestError.response ? getApiError(requestError) : requestError.message);
    } finally {
      setIsSavingDelegateCategory(false);
    }
  }

  async function handleArchiveDelegateCategory(category) {
    if (!delegateCategoriesConference) return;
    if (!window.confirm(`Archive the “${category.name}” delegate category?`)) return;

    setError("");
    setNotice("");
    try {
      await archiveDelegateCategory(
        organizationId,
        delegateCategoriesConference.id,
        category.id,
      );
      setDelegateCategories((current) => current.filter((item) => item.id !== category.id));
      if (editingDelegateCategoryId === category.id) {
        setEditingDelegateCategoryId("");
        setDelegateCategoryForm(initialDelegateCategoryForm);
      }
      setNotice("Delegate category archived.");
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  async function handleOrganizationChange(event) {
    const id = event.target.value;
    if (showForm && !window.confirm("Changing event teams will clear the current event setup. Continue?")) return;
    delegateCategoryRequestId.current += 1;
    setShowForm(false);
    setForm(initialForm);
    setShowCategoryForm(false);
    setShowVenueForm(false);
    setCategoryName("");
    setVenueForm({ name: "", city: "", country: "" });
    setOrganizationId(id);
    setIsLoadingDelegateCategories(false);
    setDelegateCategoriesConference(null);
    setDelegateCategories([]);
    setDelegateCategoriesLoadError("");
    setEditingDelegateCategoryId("");
    setDelegateCategoryForm(initialDelegateCategoryForm);
    await loadWorkspace(id, {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    });
  }

  async function handleStatusChange(event) {
    const status = event.target.value;
    setStatusFilter(status);
    await loadWorkspace(organizationId, {
      ...(status ? { status } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    });
  }

  async function handleSearch(event) {
    event.preventDefault();
    await loadWorkspace(organizationId, {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    });
  }

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then(async (currentUser) => {
        if (!active) return;
        try {
          const result = await getOrganizations();
          if (!active) return;
          setUser(currentUser);
          setOrganizations(result);
          const query = new URLSearchParams(window.location.search);
          const requestedOrganizationId = query.get("organizationId");
          const requestedConferenceId = query.get("conferenceId");
          const firstOrganizationId = requestedOrganizationId
            ? (result.some((team) => team.id === requestedOrganizationId) ? requestedOrganizationId : "")
            : result[0]?.id || "";
          setOrganizationId(firstOrganizationId);
          setOrganizationsLoaded(true);
          if ((requestedOrganizationId && !firstOrganizationId) || (requestedConferenceId && !requestedOrganizationId)) {
            setOrganizationId("");
            setError("The requested event team is unavailable. Choose an accessible team to continue.");
            setIsLoading(false);
            return;
          }
          if (firstOrganizationId) {
            const requestedName = firstOrganizationId === requestedOrganizationId ? query.get("eventName")?.trim() : "";
            if (requestedName && !requestedConferenceId) setSearch(requestedName);
            await loadWorkspace(firstOrganizationId, requestedConferenceId ? { conferenceId: requestedConferenceId } : requestedName ? { search: requestedName } : {});
          } else {
            setIsLoading(false);
          }
        } catch (requestError) {
          if (active) {
            setError(getApiError(requestError));
            setIsLoading(false);
          }
        }
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else {
          setError(getApiError(requestError));
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [loadWorkspace, router]);

  if (!organizationsLoaded && isLoading) {
    return <EventDashboardShell superAdmin><div className="super-admin-layout"><AdminWorkspaceSidebar section="conferences" /><div className="super-admin-loading" role="status">Loading event workspace...</div></div></EventDashboardShell>;
  }

  return (
    <EventDashboardShell superAdmin disabled={isSaving || isSavingDelegateCategory}>
      <div className="super-admin-layout">
      <AdminWorkspaceSidebar section="conferences" disabled={isSaving || isSavingDelegateCategory} />
      <section className="super-admin-main event-management-workspace">
        <div className="event-page-heading">
          <div>
            <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> EVENTS</p>
            <h1>Event setup</h1>
            <p>{canCreateDirectly ? "Create and manage events for this company." : "Create a client request, then manage the approved private draft here."}</p>
          </div>
          {organizations.length > 0 && (
            <div>
              <label className="form-label" htmlFor="organization">Event team</label>
              <select id="organization" className="form-select" disabled={isSaving || isSavingDelegateCategory || Boolean(draftSetupId)} value={organizationId} onChange={handleOrganizationChange}>
                {!organizationId && <option value="">Choose an event team</option>}
                {organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}
              </select>
            </div>
          )}
        </div>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}

        {organizations.length === 0 ? (
          <div className="account-panel">
            <div className="admin-shortcut-icon"><AppIcon name="building" /></div>
            <div>
              <h2>No organization workspace yet</h2>
              <p>
                {user?.roles?.includes("super-admin")
                  ? "Create an organization before setting up its conferences."
                  : "Ask your platform administrator to add you to an organization."}
              </p>
              {user?.roles?.includes("super-admin") && <Link className="btn btn-primary" href="/admin/organizations">Create organization</Link>}
            </div>
          </div>
        ) : !organizationId ? null : (
          <>
            <div className="event-summary-grid" aria-label="Event summary">
              <div><span><AppIcon name="calendar-days" /></span><small>Total events</small><strong>{conferences.length}</strong></div>
              <div><span><AppIcon name="calendar-check" /></span><small>Published</small><strong>{conferences.filter((conference) => conference.status === "published").length}</strong></div>
              <div><span><AppIcon name="calendar-check" /></span><small>Drafts</small><strong>{conferences.filter((conference) => conference.status === "draft").length}</strong></div>
              <div><span><AppIcon name="building" /></span><small>Venues</small><strong>{venues.length}</strong></div>
            </div>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
              <form className="d-flex flex-wrap gap-2" onSubmit={handleSearch}>
                <input className="form-control" aria-label="Search conferences" placeholder="Search conferences" disabled={Boolean(draftSetupId) || isSaving} value={search} onChange={(event) => setSearch(event.target.value)} />
                <select className="form-select" aria-label="Filter by status" disabled={Boolean(draftSetupId) || isSaving} value={statusFilter} onChange={handleStatusChange}>
                  <option value="">All statuses</option>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="completed">Completed</option>
                </select>
                <button className="btn btn-outline-secondary" type="submit" disabled={Boolean(draftSetupId) || isSaving}>Search</button>
              </form>
              <div className="d-flex flex-wrap gap-2">
                {canManage && (
                  <>
                    <button className="btn btn-outline-secondary" disabled={isSaving || Boolean(draftSetupId)} onClick={() => setShowCategoryForm((value) => !value)}>Add event category</button>
                    <button className="btn btn-outline-secondary" disabled={isSaving} onClick={() => setShowVenueForm((value) => !value)}>Add venue</button>
                    {canCreateDirectly && <button className="btn btn-primary" disabled={isLoading || isSaving || Boolean(draftSetupId)} onClick={() => {
                      if (showForm) return;
                      const team = organizations.find((item) => item.id === organizationId);
                      setForm({ ...initialForm, timezone: team?.timezone || "UTC", currency: team?.currency || "USD" });
                      setError("");
                      setNotice("");
                      setShowForm(true);
                    }}><AppIcon name="plus" className="me-2" />Create event</button>}
                  </>
                )}
              </div>
            </div>

            {showCategoryForm && (
              <form className="workspace-inline-form" onSubmit={handleCategorySubmit}>
                <label className="form-label" htmlFor="categoryName">New category</label>
                <div className="d-flex gap-2">
                  <input id="categoryName" className="form-control" required maxLength={120} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Cardiology" />
                  <button className="btn btn-primary" type="submit">Save category</button>
                </div>
              </form>
            )}

            {showVenueForm && (
              <form className="workspace-inline-form" onSubmit={handleVenueSubmit}>
                <span className="form-label">New venue</span>
                <fieldset className="row g-2" disabled={isSaving}><legend className="visually-hidden">New venue details</legend>
                  <div className="col-md-4"><input className="form-control" aria-label="Venue name" placeholder="Venue name" required maxLength={180} value={venueForm.name} onChange={(event) => setVenueForm({ ...venueForm, name: event.target.value })} /></div>
                  <div className="col-md-3"><input className="form-control" aria-label="City" placeholder="City" required maxLength={100} value={venueForm.city} onChange={(event) => setVenueForm({ ...venueForm, city: event.target.value })} /></div>
                  <div className="col-md-3"><input className="form-control" aria-label="Country" placeholder="Country" required maxLength={100} value={venueForm.country} onChange={(event) => setVenueForm({ ...venueForm, country: event.target.value })} /></div>
                  <div className="col-md-2"><button className="btn btn-primary w-100" type="submit">Save venue</button></div>
                </fieldset>
              </form>
            )}

            {showForm && (
              <EventSetupForm form={form} setForm={setForm} categories={categories} venues={venues}
                teamName={organizations.find((item) => item.id === organizationId)?.name || ""}
                isSaving={isSaving} onSubmit={handleSubmit} onCancel={() => {
                  if (!window.confirm("Discard this event setup? Nothing has been saved yet.")) return;
                  setShowForm(false);
                  setForm(initialForm);
                }} />
            )}

            {draftSetupId && conferences.filter((conference) => conference.id === draftSetupId).map((conference) => <DraftSetupForm key={conference.id} conference={conference} venues={venues} saving={isSaving} error={draftSetupError} onSave={(changes) => saveDraftSetup(conference, changes)} onCancel={() => { setDraftSetupId(""); setDraftSetupError(""); }} />)}

            <div className="account-panel d-block p-0 overflow-hidden">
              {isLoading ? (
                <div className="p-5 text-center"><span className="spinner-border spinner-border-sm text-primary" role="status" /><span className="ms-2 text-secondary">Loading conferences...</span></div>
              ) : error && conferences.length === 0 ? null : conferences.length === 0 ? (
                <div className="p-5 text-center text-secondary">No conferences match this view. Create one to get started.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0 event-list-table" role="table">
                    <thead><tr><th>Event</th><th>Category</th><th>Venue</th><th>Starts (event timezone)</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {conferences.map((conference) => (
                        <Fragment key={conference.id}>
                          <tr className="event-list-row">
                            <td><span className="event-list-label" aria-hidden="true">Event</span><strong>{conference.name}</strong><small className="d-block text-secondary">{conference.slug}</small></td>
                            <td><span className="event-list-label" aria-hidden="true">Category</span>{conference.category?.name || "—"}</td>
                            <td><span className="event-list-label" aria-hidden="true">Venue</span>{conference.venue?.name || "—"}</td>
                            <td><span className="event-list-label" aria-hidden="true">Starts</span>{new Date(conference.starts_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: conference.timezone })}<small className="d-block text-secondary">{conference.timezone}</small></td>
                            <td><span className="event-list-label" aria-hidden="true">Status</span><span className={`role-tag status-${conference.status}`}>{conference.status}</span><small className="d-block text-secondary">Payment {conference.requires_payment ? "required" : "optional"} for new applications</small></td>
                            <td>
                              <span className="event-list-label" aria-hidden="true">Actions</span>
                              <div className="event-action-menu">
                                {conference.status === "draft" && canManage && !draftSetupId && <button className="btn btn-sm btn-primary" disabled={isSaving || isSavingDelegateCategory || showForm} onClick={() => {
                                  delegateCategoryRequestId.current += 1;
                                  setDelegateCategoriesConference(null);
                                  setIsLoadingDelegateCategories(false);
                                  setShowCategoryForm(false);
                                  setDraftSetupError("");
                                  setDraftSetupId(conference.id);
                                }}>Complete setup</button>}
                                {conference.status === "published" && <Link className="btn btn-sm btn-primary" href={`/conferences/${encodeURIComponent(conference.slug)}/register`}>Open registration</Link>}
                                {canManage && conference.status === "draft" && <button className="btn btn-sm btn-outline-secondary" disabled={isSaving || Boolean(draftSetupId)} onClick={() => handleToggleDelegateCategories(conference)}>
                                  {delegateCategoriesConference?.id === conference.id ? "Close categories" : "Fees & categories"}
                                </button>}
                                <div className="event-actions-more">
                                  <button
                                    type="button"
                                    className="event-actions-toggle"
                                    aria-expanded={openActionsId === conference.id}
                                    disabled={isSaving || Boolean(draftSetupId)}
                                    onClick={() => setOpenActionsId((current) => current === conference.id ? "" : conference.id)}
                                  >
                                    More actions
                                  </button>
                                  {openActionsId === conference.id && (
                                  <div className="event-actions-popover">
                                    {!draftSetupId && hasTeamPermission(user, organizationId, "conferences.view") && hasTeamPermission(user, organizationId, "registrations.view") && <Link href={`/admin/registrations?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conference.id)}`}>Registrations</Link>}
                                    {!draftSetupId && conference.status === "published" && hasTeamPermission(user, organizationId, "attendance.scan") && <Link href={`/admin/attendance?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conference.id)}`}>Gate check-in</Link>}
                                    {!draftSetupId && (hasTeamPermission(user, organizationId, "attendance.scan") || hasTeamPermission(user, organizationId, "reports.view")) && <Link href={`/admin/session-attendance?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conference.id)}`}>Session attendance</Link>}
                                    {!draftSetupId && conference.status === "published" && hasTeamPermission(user, organizationId, "staff.manage") && <Link href={`/admin/gates?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conference.id)}`}>Entry gates</Link>}
                                    {canManage && conference.status === "draft" && <button type="button" disabled={isSaving || Boolean(draftSetupId)} onClick={() => { setOpenActionsId(""); handlePublish(conference); }}>Publish event</button>}
                                    {canManage && <button type="button" disabled={isSaving || Boolean(draftSetupId)} onClick={() => { setOpenActionsId(""); handlePaymentPolicy(conference); }}>Payments: {conference.requires_payment ? "required" : "optional"}</button>}
                                    {canManage && <button type="button" disabled={isSaving || Boolean(draftSetupId)} onClick={() => { setOpenActionsId(""); handleToggleDelegateCategories(conference); }}>Registration categories</button>}
                                    {canManage && <button className="danger" type="button" disabled={isSaving || Boolean(draftSetupId)} onClick={() => { setOpenActionsId(""); handleArchive(conference); }}>Archive event</button>}
                                  </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                          {delegateCategoriesConference?.id === conference.id && (
                            <tr className="event-list-category-row">
                              <td colSpan={6} className="bg-light">
                                <div className="registration-category-panel p-3">
                                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                                    <div>
                                      <strong>Step 2: Registration categories &amp; fees</strong>
                                      <p className="small text-secondary mb-0">
                                        Fees use {conference.currency} and are entered in major units (for example 250.00). Submitted applications keep their original fee.
                                      </p>
                                    </div>
                                    <span className="role-tag">{delegateCategories.length} categories</span>
                                  </div>

                                  {delegateCategoriesLoadError ? (
                                    <div className="alert alert-danger" role="alert">
                                      {delegateCategoriesLoadError} Close this panel and reopen it to try again.
                                    </div>
                                  ) : isLoadingDelegateCategories ? (
                                    <p className="small text-secondary mb-3">Loading delegate categories...</p>
                                  ) : delegateCategories.length === 0 ? (
                                    <p className="small text-secondary mb-3">Add a category such as Doctor or Student and set its fee. Use 0 for free entry. Registration also requires a published event within its application dates.</p>
                                  ) : (
                                    <div className="table-responsive mb-3">
                                      <table className="table table-sm align-middle mb-0 category-list-table" role="table">
                                        <thead><tr><th>Name</th><th>Fee</th><th>Capacity</th><th>Status</th><th>Actions</th></tr></thead>
                                        <tbody>
                                          {delegateCategories.map((category) => (
                                            <tr key={category.id}>
                                              <td>
                                                <span className="event-list-label" aria-hidden="true">Name</span>
                                                <strong>{category.name}</strong>
                                                {category.description && <small className="d-block text-secondary">{category.description}</small>}
                                              </td>
                                              <td><span className="event-list-label" aria-hidden="true">Fee</span><RegistrationPricing category={category} timezone={conference.timezone} /></td>
                                              <td><span className="event-list-label" aria-hidden="true">Capacity</span>{category.capacity ?? "Unlimited"}{category.capacity !== null && category.available === false ? " · Full" : ""}</td>
                                              <td><span className="event-list-label" aria-hidden="true">Status</span><span className={`role-tag ${category.is_active ? "status-published" : "status-draft"}`}>{category.is_active ? "Active" : "Inactive"}</span></td>
                                              <td>
                                                <span className="event-list-label" aria-hidden="true">Actions</span>
                                                <div className="d-flex gap-2">
                                                  <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => startEditingDelegateCategory(category)}>Edit</button>
                                                  <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => handleArchiveDelegateCategory(category)}>Archive</button>
                                                </div>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}

                                  <form className="workspace-inline-form mb-0" onSubmit={handleDelegateCategorySubmit}>
                                    <h2>{editingDelegateCategoryId ? "Edit registration category" : "Add registration category"}</h2>
                                    <div className="row g-2">
                                      <div className="col-md-3">
                                        <label className="form-label" htmlFor={`delegate-category-name-${conference.id}`}>Name</label>
                                        <input id={`delegate-category-name-${conference.id}`} className="form-control" required maxLength={120} value={delegateCategoryForm.name} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, name: event.target.value })} placeholder="e.g. Resident" />
                                      </div>
                                      <div className="col-md-3">
                                        <label className="form-label" htmlFor={`delegate-category-fee-${conference.id}`}>Normal fee ({conference.currency})</label>
                                        <input id={`delegate-category-fee-${conference.id}`} className="form-control" type="number" min="0" max="9999999999.99" step="0.01" required value={delegateCategoryForm.fee} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, fee: event.target.value })} />
                                      </div>
                                      <div className="col-md-2">
                                        <label className="form-label" htmlFor={`delegate-category-capacity-${conference.id}`}>Attendee limit</label>
                                        <input id={`delegate-category-capacity-${conference.id}`} className="form-control" type="number" min="1" max="1000000" value={delegateCategoryForm.capacity} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, capacity: event.target.value })} placeholder="Unlimited" />
                                      </div>
                                      <div className="col-md-4 d-flex align-items-end gap-3">
                                        <div className="form-check mb-2">
                                          <input id={`delegate-category-active-${conference.id}`} className="form-check-input" type="checkbox" checked={delegateCategoryForm.is_active} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, is_active: event.target.checked })} />
                                          <label className="form-check-label" htmlFor={`delegate-category-active-${conference.id}`}>Active for registration</label>
                                        </div>
                                      </div>
                                      <div className="col-12"><p className="small text-secondary">Optional pricing phases apply to future submissions across all registration channels. Cutoff inputs use your browser&apos;s local timezone; saved previews use the event timezone. Clearing a phase restores normal pricing. Existing applications/invoices keep their saved fees.</p></div>
                                      {["early", "late"].map((phase) => {
                                        const cutoff = phase === "early" ? "early_ends_at" : "late_starts_at";
                                        return <div className="col-md-6" key={phase}>
                                          <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={delegateCategoryForm[`${phase}_enabled`]} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, [`${phase}_enabled`]: event.target.checked })} />Enable {phase} pricing</label>
                                          <fieldset disabled={!delegateCategoryForm[`${phase}_enabled`] || isSavingDelegateCategory}>
                                            <label className="d-block mb-2">{phase === "early" ? "Early" : "Late"} fee ({conference.currency})<input className="form-control" type="number" min="0" max="9999999999.99" step="0.01" required value={delegateCategoryForm[`${phase}_fee`]} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, [`${phase}_fee`]: event.target.value })} /></label>
                                            <label className="d-block mb-2">{phase === "early" ? "Early ends (exclusive)" : "Late starts (inclusive)"}<input className="form-control" type="datetime-local" step="0.001" required value={delegateCategoryForm[cutoff]} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, [cutoff]: event.target.value })} /></label>
                                          </fieldset>
                                        </div>;
                                      })}
                                      <div className="col-12">
                                        <label className="form-label" htmlFor={`delegate-category-description-${conference.id}`}>Description (optional)</label>
                                        <textarea id={`delegate-category-description-${conference.id}`} className="form-control" rows={2} maxLength={5000} value={delegateCategoryForm.description} onChange={(event) => setDelegateCategoryForm({ ...delegateCategoryForm, description: event.target.value })} />
                                      </div>
                                    </div>
                                    <div className="d-flex justify-content-end gap-2 mt-3">
                                      {editingDelegateCategoryId && <button className="btn btn-outline-secondary" type="button" onClick={() => {
                                        setEditingDelegateCategoryId("");
                                        setDelegateCategoryForm(initialDelegateCategoryForm);
                                      }}>Cancel edit</button>}
                                      <button className="btn btn-primary" type="submit" disabled={isSavingDelegateCategory || isLoadingDelegateCategories}>
                                        {isSavingDelegateCategory ? "Saving..." : editingDelegateCategoryId ? "Save changes" : "Create category"}
                                      </button>
                                    </div>
                                  </form>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {pagination && pagination.last_page > 1 && (
                <div className="workspace-pagination">
                  <span>Page {pagination.current_page} of {pagination.last_page}</span>
                  <div className="d-flex gap-2">
                    <button className="btn btn-sm btn-outline-secondary" disabled={!pagination.prev_page_url || Boolean(draftSetupId) || isSaving} onClick={() => loadWorkspace(organizationId, { page: pagination.current_page - 1, ...(statusFilter ? { status: statusFilter } : {}), ...(search.trim() ? { search: search.trim() } : {}) })}>Previous</button>
                    <button className="btn btn-sm btn-outline-secondary" disabled={!pagination.next_page_url || Boolean(draftSetupId) || isSaving} onClick={() => loadWorkspace(organizationId, { page: pagination.current_page + 1, ...(statusFilter ? { status: statusFilter } : {}), ...(search.trim() ? { search: search.trim() } : {}) })}>Next</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>
      </div>
    </EventDashboardShell>
  );
}
