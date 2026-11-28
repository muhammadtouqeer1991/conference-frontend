"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { formatBudgetMoney } from "@/services/client-planning";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import AppIcon from "@/components/AppIcon";
import ClientRequestDetails from "@/components/ClientRequestDetails";
import EventTypeManager from "@/components/EventTypeManager";
import RequestReviewPanel from "@/components/RequestReviewPanel";
import Link from "next/link";

function MiniChart({ values, title }) {
  const total = values.reduce((sum, item) => sum + item.value, 0);
  return <section className="account-panel d-block super-chart"><h2>{title}</h2><div className="super-chart-bars">
    {values.map((item) => <div key={item.label}><span>{item.label}</span><div><i style={{ width: `${total ? Math.max(4, item.value / total * 100) : 0}%` }} /></div><strong>{item.value}</strong></div>)}
  </div></section>;
}

const sections = [
  { id: "overview", title: "Dashboard", icon: "chart-line", description: "A clear view of your clients and incoming event requirements." },
  { id: "requirements", title: "Client requirements", icon: "calendar-check", description: "Read client briefs, budget ranges and requested arrangements." },
  { id: "types", title: "Event types", icon: "calendar-days", description: "Manage the event types clients can choose when creating a requirement." },
];

export default function SuperAdminDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const section = sections.find((item) => item.id === searchParams.get("section"))?.id || "overview";
  const [summary, setSummary] = useState(null);
  const [requests, setRequests] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [reviewId, setReviewId] = useState("");
  const currentSection = sections.find((item) => item.id === section);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/admin/client-summary"),
      api.get("/admin/event-requests", { params: { page, status: status || undefined, organization_id: organizationId || undefined } }),
    ]).then(([totals, entries]) => {
      if (active) { setSummary(totals.data.data); setRequests(entries.data); setError(""); }
    }).catch((failure) => {
      if (active) setError(getApiError(failure));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, status, organizationId, attempt]);

  function reload() { setLoading(true); setAttempt((value) => value + 1); }

  return <div className="super-admin-layout">
    <AdminWorkspaceSidebar section={section} onSectionChange={(value) => router.replace(value === "overview" ? "/admin" : `/admin?section=${value}`, { scroll: false })} requirementCount={summary?.total_requirements} />
    <div className="super-admin-main">
      <div className="super-admin-page-heading">
        <div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> {currentSection.title}</p><h1>{section === "overview" ? "Dashboard overview" : currentSection.title}</h1><p>{currentSection.description}</p></div>
        {section !== "types" && <button className="btn btn-outline-secondary" disabled={loading} onClick={reload}><AppIcon name="arrow-right" />Refresh</button>}
      </div>
      {section === "types" ? <EventTypeManager /> : <>
        {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" onClick={reload}>Try again</button></div>}
        {loading ? <div className="super-admin-loading" role="status">Loading clients and requirements...</div> : !error && <>
          {section === "overview" && <>
            <section className="account-panel d-block super-quick-start"><div><span className="eyebrow">PLATFORM OVERVIEW</span><h2>Run all companies from one place</h2><p>Create a company and its admin login, then monitor its events and registrations without opening each workspace.</p></div><Link className="btn btn-primary" href="/admin/organizations">Create company & admin <AppIcon name="arrow-right" /></Link></section>
            <section className="super-platform-stats" aria-label="Platform totals">
              {[
                ["Companies", summary.total_companies, "building"],
                ["Events", summary.total_events, "calendar-days"],
                ["Users", summary.total_users, "user-doctor"],
                ["Registrations", summary.total_registrations, "qrcode"],
                ["Clients", summary.total_clients, "user-doctor"],
                ["Requirements", summary.total_requirements, "calendar-check"],
              ].map(([label, value, icon]) => <article className="super-admin-stat" key={label}><div className="super-admin-stat-top"><h2>{label}</h2><span className="super-admin-stat-icon"><AppIcon name={icon} /></span></div><strong>{value}</strong><p>Platform-wide total</p></article>)}
            </section>
            <section className="row g-4 mb-4"><div className="col-lg-6"><MiniChart title="Registration status" values={Object.entries(summary.registration_statuses || {}).map(([label, value]) => ({ label: label.replaceAll("_", " "), value }))} /></div><div className="col-lg-6"><MiniChart title="Event status" values={Object.entries(summary.event_statuses || {}).map(([label, value]) => ({ label: label.replaceAll("_", " "), value }))} /></div></section>
            <section className="account-panel d-block mb-4"><div className="super-company-heading"><div><span className="eyebrow">COMPANIES</span><h2>Company activity</h2></div><Link href="/admin/organizations">Manage companies <AppIcon name="arrow-right" /></Link></div>{summary.companies.length === 0 ? <p>No companies created yet.</p> : <div className="super-company-list">{summary.companies.map((company) => <Link href={`/admin/conferences?organizationId=${encodeURIComponent(company.id)}`} key={company.id}><strong>{company.name}</strong><span>{company.events} events · {company.requirements || 0} requirements · {company.registrations} registrations · {company.admins} members</span><AppIcon name="arrow-right" /></Link>)}</div>}</section>
          </>}
          <section className="super-admin-requests-panel" aria-labelledby="incoming-requirements">
            <div className="super-admin-panel-heading">
              <div><h2 id="incoming-requirements">Incoming requirements <span>{requests.total}</span></h2><p>Select a requirement to read the full client brief.</p></div>
              <div className="super-requirement-filters"><label><span className="visually-hidden">Company</span><select className="form-select" value={organizationId} onChange={(event) => { setLoading(true); setPage(1); setOrganizationId(event.target.value); }}>
                <option value="">All companies & queues</option><option value="unassigned">Unassigned / platform queue</option>
                {summary.companies?.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
              </select></label><label><span className="visually-hidden">Status</span><select className="form-select" value={status} onChange={(event) => { setLoading(true); setPage(1); setStatus(event.target.value); }}>
                <option value="">All statuses</option>
                {["submitted", "reviewing", "quoted", "changes_requested", "accepted", "declined", "planned"].map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
              </select></label></div>
            </div>
            {!requests.data.length ? <div className="super-admin-empty"><AppIcon name="calendar-check" /><h3>No requirements {status ? "with this status " : ""}yet</h3><p>Client briefs will appear here once they are submitted.</p></div> : <div className="admin-client-requests">
              <div className="super-admin-list-labels" aria-hidden="true"><span>CLIENT / REQUIREMENT</span><span>EVENT TYPE / STATUS</span><span>BUDGET RANGE</span><span /></div>
              {requests.data.map((request) => <details key={request.id} className="admin-client-request">
                <summary>
                  <span className="super-admin-request-client"><span className="super-admin-client-avatar" aria-hidden="true">{request.client.name.slice(0, 1).toUpperCase()}</span><span><strong>{request.title}</strong><small>{request.client.name} &middot; {new Date(request.created_at).toLocaleDateString()}</small></span></span>
                  <span className="super-admin-request-type">{request.event_type_name || request.event_type}<small><span className={`super-admin-status status-${request.status}`}>{request.status.replaceAll("_", " ")}</span> · {request.conference?.organization_name || "Unassigned queue"}</small></span>
                  <span className="super-admin-request-budget">{formatBudgetMoney(request.budget_min_minor, request.currency)}<small>to {formatBudgetMoney(request.budget_max_minor, request.currency)}</small></span>
                  <span className="super-admin-detail-toggle"><AppIcon name="arrow-right" /><span className="visually-hidden">View requirement details</span></span>
                </summary>
                <div className="admin-client-request-body"><ClientRequestDetails request={request} />
                  <button className="btn btn-primary mt-3" aria-expanded={reviewId === request.id} onClick={() => setReviewId(reviewId === request.id ? "" : request.id)}>{reviewId === request.id ? "Close review actions" : "Review requirement / Prepare quotation"}</button>
                  {reviewId === request.id && <RequestReviewPanel request={request} onUpdate={(updated) => setRequests((current) => ({ ...current, data: current.data.map((entry) => entry.id === updated.id ? updated : entry) }))} />}
                </div>
              </details>)}
            </div>}
            <div className="super-admin-panel-footer">
              <span>{requests.total ? `${requests.from}-${requests.to} of ${requests.total} requirements` : "0 requirements"}</span>
              {requests.last_page > 1 && <nav className="d-flex align-items-center gap-2" aria-label="Requirement pages">
                <button className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous</button>
                <span>{requests.current_page} / {requests.last_page}</span>
                <button className="btn btn-outline-secondary" disabled={page >= requests.last_page} onClick={() => { setLoading(true); setPage(page + 1); }}>Next</button>
              </nav>}
            </div>
          </section>
        </>}
      </>}
    </div>
  </div>;
}
