"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventDashboardShell from "@/components/EventDashboardShell";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import RegistrationIdentityReveal from "@/components/RegistrationIdentityReveal";
import { getApiError, getCurrentUser } from "@/services/auth";
import { hasTeamPermission } from "@/services/permissions";
import { getOrganizations } from "@/services/conferences";
import { getAllRecords, teamPath } from "@/services/admin-events";
import {
  approveRegistration,
  getConferenceRegistrations,
  rejectRegistration,
} from "@/services/registrations";

function formatFee(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
  }).format((amount || 0) / 100);
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "—";
}

function financeLink(organizationId, conferenceId, invoiceId) {
  const query = new URLSearchParams({ organizationId, conferenceId });
  if (invoiceId) query.set("invoiceId", invoiceId);
  return `/admin/finance?${query}`;
}

export default function RegistrationReviewPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [user, setUser] = useState(null);
  const [conferences, setConferences] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [registrations, setRegistrations] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [statusFilter, setStatusFilter] = useState("submitted");
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [groupId, setGroupId] = useState("");
  const [rejectingId, setRejectingId] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [nextInvoice, setNextInvoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    let hasOrganization = false;

    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser); return getOrganizations(); })
      .then((result) => {
        if (!active) return;
        setOrganizations(result);
        const query = new URLSearchParams(window.location.search);
        const requestedTeam = query.get("organizationId");
        const selectedTeam = result.some((team) => team.id === requestedTeam) ? requestedTeam : requestedTeam ? "" : result[0]?.id || "";
        hasOrganization = Boolean(selectedTeam);
        if (requestedTeam && !selectedTeam) setError("The requested event team is unavailable. Select an accessible team to continue.");
        setOrganizationId(selectedTeam);
        if (selectedTeam === requestedTeam) setGroupId(query.get("groupId") || "");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active && !hasOrganization) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!organizationId) {
      return undefined;
    }

    let active = true;
    let hasConference = false;

    getAllRecords(`${teamPath(organizationId)}/conferences`)
      .then((events) => {
        if (!active) return;
        setConferences(events);
        const query = new URLSearchParams(window.location.search);
        const requestedEvent = query.get("organizationId") === organizationId ? query.get("conferenceId") : null;
        const selected = events.some((item) => item.id === requestedEvent) ? requestedEvent : requestedEvent ? "" : events[0]?.id || "";
        hasConference = Boolean(selected);
        if (requestedEvent && !selected) setError("The requested event is unavailable in this team. Select an event to continue.");
        setConferenceId((current) => events.some((item) => item.id === current)
          ? current
          : selected);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active && !hasConference) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) {
      return undefined;
    }

    let active = true;

    getConferenceRegistrations(organizationId, conferenceId, {
      per_page: 50,
      page,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(submittedSearch ? { search: submittedSearch } : {}),
      ...(groupId ? { group_id: groupId } : {}),
    })
      .then((response) => {
        if (active) {
          setLoadFailed(false);
          const newLastPage = response.meta?.last_page || 1;
          setRegistrations(response.data);
          setLastPage(newLastPage);
          if (page > newLastPage) setPage(newLastPage);
        }
      })
      .catch((requestError) => {
        if (active) {
          setRegistrations([]);
          setLastPage(1);
          setLoadFailed(true);
          setError(getApiError(requestError));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId, conferenceId, statusFilter, submittedSearch, groupId, page, revision]);

  function canPerform(permission) {
    return hasTeamPermission(user, organizationId, permission);
  }

  async function reload() {
    const response = await getConferenceRegistrations(organizationId, conferenceId, {
      per_page: 50,
      page,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(submittedSearch ? { search: submittedSearch } : {}),
      ...(groupId ? { group_id: groupId } : {}),
    });
    setRegistrations(response.data);
    const newLastPage = response.meta?.last_page || 1;
    setLastPage(newLastPage);
    if (page > newLastPage) { setIsLoading(true); setPage(newLastPage); }
  }

  async function handleApprove(registration) {
    if (!window.confirm(`Approve ${registration.registration_number} for ${registration.delegate?.name}? An invoice will be created from the saved fee. Payment and pass issuance follow this application's policy.`)) return;
    setError("");
    setNotice("");
    setNextInvoice(null);
    setIsSaving(true);
    try {
      const approved = await approveRegistration(organizationId, conferenceId, registration.id);
      setNextInvoice(approved.invoice || null);
      setNotice(`Application ${registration.registration_number} approved. Its invoice was created from the saved fee. If the fee is nonzero and payment is required, the finance team must independently verify payment before a pass is issued.`);
      try {
        await reload();
      } catch (refreshError) {
        setRegistrations([]);
        setLoadFailed(true);
        setError(`Decision saved, but applications could not be refreshed: ${getApiError(refreshError)}`);
      }
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleReject(event) {
    event.preventDefault();
    if (!rejectingId || !rejectionReason.trim()) return;

    setError("");
    setNotice("");
    setNextInvoice(null);
    setIsSaving(true);
    try {
      await rejectRegistration(organizationId, conferenceId, rejectingId, rejectionReason.trim());
      setNotice("Application rejected and the decision was recorded.");
      setRejectingId("");
      setRejectionReason("");
      try {
        await reload();
      } catch (refreshError) {
        setRegistrations([]);
        setLoadFailed(true);
        setError(`Decision saved, but applications could not be refreshed: ${getApiError(refreshError)}`);
      }
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  const content = <>
      <section className="super-admin-main event-management-workspace">
        <div className="registration-page-heading">
          <div>
            <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> ATTENDEES</p>
            <h1>Registrations</h1>
            <p>Review applications, verify payment and manage entry passes.</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {organizationId && conferenceId && canPerform("conferences.view") && canPerform("payments.view") && <Link className="btn btn-outline-secondary align-self-end" aria-disabled={isSaving} onClick={(event) => { if (isSaving) event.preventDefault(); }} href={financeLink(organizationId, conferenceId)}>Payments &amp; invoices</Link>}
            <div>
              <label className="form-label" htmlFor="review-organization">Event team</label>
              <select id="review-organization" className="form-select" disabled={isSaving} value={organizationId} onChange={(event) => {
                if (event.target.value === organizationId) return;
                setIsLoading(true);
                setError("");
                setNotice("");
                setNextInvoice(null);
                setOrganizationId(event.target.value);
                setGroupId("");
                setConferenceId("");
                setConferences([]);
                setRegistrations([]);
                setPage(1); setRejectingId(""); setRejectionReason("");
              }}>
                {!organizationId && <option value="">Select an event team</option>}
                {organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="review-conference">Event</label>
              <select id="review-conference" className="form-select" disabled={isSaving} value={conferenceId} onChange={(event) => {
                if (event.target.value === conferenceId) return;
                setIsLoading(true);
                setError("");
                setNotice("");
                setNextInvoice(null);
                setConferenceId(event.target.value);
                setGroupId("");
                setPage(1); setRejectingId(""); setRejectionReason("");
              }}>
                {!conferenceId && <option value="">Select an event</option>}
                {conferences.map((conference) => <option value={conference.id} key={conference.id}>{conference.name}</option>)}
              </select>
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger" role="alert">{error} {organizationId && conferenceId && <button className="btn btn-sm btn-outline-danger ms-2" disabled={isSaving} onClick={() => { setError(""); setIsLoading(true); setRevision((value) => value + 1); }}>Retry applications</button>}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}
          {nextInvoice && canPerform("conferences.view") && canPerform("payments.view") && <div className="mt-2"><Link className="btn btn-sm btn-outline-success" aria-disabled={isSaving} onClick={(event) => { if (isSaving) event.preventDefault(); }} href={financeLink(organizationId, conferenceId, nextInvoice.id)}>View this invoice</Link></div>}
        </div>}

        {organizations.length === 0 && !isLoading ? (
          <div className="account-panel">
            <div className="admin-shortcut-icon"><AppIcon name="building" /></div>
            <div><h2>No organization access</h2><p>Your account does not have an organization workspace for reviewing applications.</p></div>
          </div>
        ) : !organizationId && !isLoading ? (
          <div className="account-panel d-block"><h2>Select an event team</h2><p>Choose an accessible event team to review registrations.</p></div>
        ) : !conferenceId && !isLoading ? (
          <div className="account-panel d-block"><h2>Select an event</h2><p>Choose an available event to review its registrations.</p></div>
        ) : (
          <>
            <div className="registration-summary-grid" aria-label="Registration summary">
              <article><span><AppIcon name="user-doctor" /></span><div><small>Shown applications</small><strong>{registrations.length}</strong></div></article>
              <article><span><AppIcon name="calendar-check" /></span><div><small>Submitted</small><strong>{registrations.filter((item) => item.status === "submitted").length}</strong></div></article>
              <article><span><AppIcon name="shield-halved" /></span><div><small>Approved</small><strong>{registrations.filter((item) => item.status === "approved").length}</strong></div></article>
              <article><span><AppIcon name="qrcode" /></span><div><small>Pass issued</small><strong>{registrations.filter((item) => item.pass_id).length}</strong></div></article>
            </div>
            <form className="registration-filter-bar" onSubmit={(event) => {
              event.preventDefault();
              const nextSearch = search.trim();
              if (nextSearch === submittedSearch) return;
              setIsLoading(true);
              setError("");
              setPage(1);
              setRejectingId(""); setRejectionReason("");
              setSubmittedSearch(nextSearch);
            }}>
              {groupId && <button className="btn btn-outline-secondary" type="button" disabled={isSaving} onClick={() => { setGroupId(""); setPage(1); setRejectingId(""); setRejectionReason(""); setIsLoading(true); }}>Clear group filter</button>}
              <label className="visually-hidden" htmlFor="registration-search">Search applications</label>
              <input id="registration-search" className="form-control" disabled={isSaving} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, or reference" />
              <select className="form-select w-auto" disabled={isSaving} aria-label="Filter by application status" value={statusFilter} onChange={(event) => {
                if (event.target.value === statusFilter) return;
                setIsLoading(true);
                setError("");
                setPage(1);
                setRejectingId(""); setRejectionReason("");
                setStatusFilter(event.target.value);
              }}>
                <option value="">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <button className="btn btn-outline-secondary" type="submit" disabled={isSaving}>Search</button>
            </form>

            {isLoading ? (
              <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading applications...</p></div>
            ) : loadFailed ? null : registrations.length === 0 ? (
              <div className="account-panel"><div><h2>No applications found</h2><p>There are no applications matching this conference and filter.</p></div></div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle registration-list-table" role="table">
                  <thead><tr><th>Delegate</th><th>Category / fee</th><th>Submitted</th><th>Status / invoice</th><th>Decision</th></tr></thead>
                  <tbody>
                    {registrations.map((registration) => (
                      <tr key={registration.id}>
                        <td>
                          <span className="event-list-label" aria-hidden="true">Delegate</span>
                          <strong>{registration.delegate?.name}</strong>
                          <div className="small text-secondary">{registration.delegate?.email}</div>
                          <div className="small text-secondary">{registration.registration_number}</div>
                          {registration.specialty && <div className="small">{registration.specialty}</div>}
                          <div className="small">Country: {registration.country_code || "Not recorded (legacy)"}</div>
                          {registration.membership_number && <div className="small">Membership: {registration.membership_number}</div>}
                          {hasTeamPermission(user, organizationId, "registrations.identity.view") && <RegistrationIdentityReveal registration={registration} />}
                          {registration.group && <div className="small">Group: {registration.group.name} / {registration.group.reference}</div>}
                        </td>
                        <td><span className="event-list-label" aria-hidden="true">Category / fee</span>{registration.category?.name}<div className="small text-secondary">{formatFee(registration.fee_minor, registration.currency)} / saved {registration.pricing_snapshot?.phase || "legacy phase not recorded"}</div></td>
                        <td><span className="event-list-label" aria-hidden="true">Submitted</span>{formatDate(registration.submitted_at)}</td>
                        <td>
                          <span className="event-list-label" aria-hidden="true">Status / invoice</span>
                          <span className="role-tag">{registration.status}</span>
                          {registration.invoice && <div className="small mt-1">{registration.invoice.invoice_number} · {registration.invoice.status}</div>}
                          {registration.invoice && canPerform("conferences.view") && canPerform("payments.view") && <Link className="btn btn-sm btn-outline-secondary mt-2 me-2" aria-disabled={isSaving} onClick={(event) => { if (isSaving) event.preventDefault(); }} href={financeLink(organizationId, conferenceId, registration.invoice.id)}>View invoice</Link>}
                          {registration.pass_id && <Link className="btn btn-sm btn-outline-primary mt-2" href={`/passes/${encodeURIComponent(registration.pass_id)}`}>Print entry card</Link>}
                        </td>
                        <td>
                          <span className="event-list-label" aria-hidden="true">Decision</span>
                          {registration.status === "submitted" ? (
                            <div className="d-flex flex-wrap gap-2">
                              {canPerform("registrations.approve") && <button className="btn btn-sm btn-primary" type="button" disabled={isSaving} onClick={() => handleApprove(registration)}>Approve</button>}
                              {canPerform("registrations.reject") && <button className="btn btn-sm btn-outline-danger" type="button" disabled={isSaving} onClick={() => {
                                setRejectingId(registration.id);
                                setRejectionReason("");
                              }}>Reject</button>}
                            </div>
                          ) : registration.decision_notes || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {lastPage > 1 && <nav className="d-flex align-items-center gap-2 my-3" aria-label="Registration pages"><button className="btn btn-outline-secondary" disabled={isSaving || isLoading || page <= 1} onClick={() => { setIsLoading(true); setRejectingId(""); setPage(page - 1); }}>Previous</button><span>Page {page} of {lastPage}</span><button className="btn btn-outline-secondary" disabled={isSaving || isLoading || page >= lastPage} onClick={() => { setIsLoading(true); setRejectingId(""); setPage(page + 1); }}>Next</button></nav>}

            {rejectingId && canPerform("registrations.reject") && (
              <form className="workspace-inline-form" onSubmit={handleReject}>
                <label className="form-label" htmlFor="rejection-reason">Reason for rejection</label>
                <textarea id="rejection-reason" className="form-control mb-2" required disabled={isSaving} maxLength={2000} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} />
                <button className="btn btn-danger me-2" type="submit" disabled={isSaving}>Confirm rejection</button>
                <button className="btn btn-outline-secondary" type="button" disabled={isSaving} onClick={() => setRejectingId("")}>Cancel</button>
              </form>
            )}
          </>
        )}
      </section>
  </>;
  return <EventDashboardShell superAdmin disabled={isSaving}><div className="super-admin-layout"><AdminWorkspaceSidebar section="registrations" disabled={isSaving} />{content}</div></EventDashboardShell>;
}
