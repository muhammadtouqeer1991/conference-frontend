"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import ClientRequestDetails, { QuotationSummary } from "@/components/ClientRequestDetails";
import { api } from "@/services/api";
import { getApiError, getCurrentUser } from "@/services/auth";
import { deleteEventQuote, deleteEventRequest, eventRequestAction } from "@/services/client-planning";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import AppIcon from "@/components/AppIcon";
import { RequestActions } from "@/components/ManageClientRequests";
import { formatBudgetMoney, formatPlanningMoney } from "@/services/client-planning";
import "../client-planning.css";

function ClientResponseForm({ request, saving, onRespond }) {
  const [decision, setDecision] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const quote = request.quotes[0];
  return <form className="planning-response-panel" onSubmit={(event) => { event.preventDefault(); onRespond(request, { quote_id: quote.id, decision, notes, confirmed }); }}>
    <div className="planning-response-heading"><span><AppIcon name="calendar-check" /></span><div><h3>Review quotation</h3><p>Version {quote.version} · Valid until {new Date(quote.expires_at).toLocaleString()}</p></div></div>
    <label className="d-block mb-3">Quotation decision<select className="form-select mt-2" required disabled={saving} value={decision} onChange={(event) => { setDecision(event.target.value); setConfirmed(false); }}><option value="">Choose your decision</option><option value="accepted">Accept quotation and agreed dates</option><option value="changes_requested">Request changes</option><option value="declined">Decline quotation</option></select></label>
    <label className="d-block mb-3">Comments / requested changes<textarea className="form-control mt-2" disabled={saving} required={decision === "changes_requested" || decision === "declined"} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    <label className="d-flex gap-2 mb-3"><input type="checkbox" disabled={saving} required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I have reviewed this quotation, its total, dates, advance and terms, and confirm my selected decision.</label>
    <button className="btn btn-primary" disabled={saving}>Send quotation decision</button>
  </form>;
}

function RequestProgress({ request }) {
  const quote = request.quotes?.[0];
  const steps = [
    ["Request submitted", true],
    ["Quotation sent", Boolean(quote)],
    ["Client decision", ["accepted", "changes_requested", "declined", "planned"].includes(request.status)],
    ["Event setup", request.status === "planned"],
  ];
  return <div className="request-progress" aria-label="Request progress">
    {steps.map(([label, complete], index) => <div className={complete ? "complete" : ""} key={label}><span>{complete ? "✓" : index + 1}</span><small>{label}</small></div>)}
  </div>;
}

export default function ClientRequestsPage() {
  const router = useRouter();
  const [requests, setRequests] = useState([]);
  const [user, setUser] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    getCurrentUser().then((current) => {
      if (!active) return null;
      setUser(current);
      if (new URLSearchParams(window.location.search).get("new") === "1") {
        router.replace("/client-requirement");
        return null;
      }
      const companyAdmin = Boolean(current?.organizations?.some((organization) => organization.role === "conference-organizer"));
      if (companyAdmin) {
        const team = current.organizations.find((organization) => organization.role === "conference-organizer");
        return api.get("/admin/event-requests", { params: { page, organization_id: team?.id } });
      }
      return api.get("/event-requests/mine", { params: { page } });
    }).then((response) => {
      if (!active || !response) return;
      setRequests(response.data.data);
      setSelectedId((current) => current || response.data.data[0]?.id || "");
      setLastPage(response.data.last_page); setLoaded(true);
    }).catch((failure) => {
      if (!active) return;
      if (failure.response?.status === 401) setUser(null);
      else setError(getApiError(failure));
      setLoaded(true);
    });
    return () => { active = false; };
  }, [page, revision, router]);
  async function deleteRequest(request) {
    if (!window.confirm(`Delete request ${request.reference}? This cannot be undone unless it has not been accepted or converted.`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await deleteEventRequest(request.id);
      setRequests((current) => current.filter((item) => item.id !== request.id));
      setSelectedId("");
      setNotice("Event request deleted.");
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuote(request, quote) {
    if (!window.confirm(`Delete quotation version ${quote.version}? Accepted or declined quotations are protected.`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await deleteEventQuote(request.id, quote.id);
      setRequests((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice("Quotation deleted.");
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setSaving(false);
    }
  }

  async function companyAction(kind, payload) {
    if (["quote", "convert", "ledger"].includes(kind) && !window.confirm(kind === "convert"
      ? "Create one private draft event from this accepted quotation?"
      : kind === "quote"
        ? "Send this quotation version to the client?"
        : "Record this verified client receipt or expense?")) return false;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await eventRequestAction(selected.id, kind, typeof payload === "function" ? payload() : payload);
      setRequests((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(kind === "quote"
        ? "Quotation sent. The client can review it."
        : kind === "convert"
          ? "Private draft event created."
          : "Requirements review saved.");
      return true;
    } catch (failure) {
      setError(getApiError(failure));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function respond(request, data) {
    if (!window.confirm("Send this decision on the displayed quotation version? Acceptance does not record payment.")) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const updated = await eventRequestAction(request.id, "respond", data, false);
      setRequests((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(data.decision === "accepted" ? "Quotation accepted. The event team can proceed to the next step; no payment was recorded." : data.decision === "changes_requested" ? "Your requested changes were sent to the event team." : "Your decision to decline was sent to the event team.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  const selected = requests.find((request) => request.id === selectedId) || requests[0];
  const latestQuote = selected?.quotes?.[0];
  const companyAdmin = Boolean(user?.organizations?.some((organization) => organization.role === "conference-organizer"));
  const content = <>
    <div className="requests-page-heading"><div><p className="super-admin-breadcrumb">COMPANY <span>/</span> REQUESTS</p><h1>Requirements & quotations</h1><p>Track every request from brief to event setup.</p></div><Link className={`btn btn-primary${saving ? " disabled" : ""}`} href="/client-requirement" aria-disabled={saving}>New event request</Link></div>
    <section>
      {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" disabled={saving} onClick={() => { setError(""); setLoaded(false); setRevision((value) => value + 1); }}>Try again</button></div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
      {!loaded ? <p role="status">Loading your event requests...</p> : !user ? <div className="account-panel d-block"><h2>Create an account or sign in first</h2><p>Your requirements and quotations stay private. After signing in, open Create requirement from your dashboard.</p><Link className="btn btn-primary me-2" href="/login?redirect=%2Fadmin">Sign in</Link><Link className="btn btn-outline-secondary" href="/register?redirect=%2Fadmin">Create account</Link></div> : <>
        <div className="request-summary-grid">
          <article><span><AppIcon name="calendar-check" /></span><div><small>Total requests</small><strong>{requests.length}</strong></div></article>
          <article><span><AppIcon name="chart-line" /></span><div><small>Waiting for quote</small><strong>{requests.filter((request) => ["submitted", "reviewing"].includes(request.status)).length}</strong></div></article>
          <article><span><AppIcon name="circle-info" /></span><div><small>Decision needed</small><strong>{requests.filter((request) => request.status === "quoted" && request.quotes[0]?.status === "sent").length}</strong></div></article>
          <article><span><AppIcon name="calendar-check" /></span><div><small>Accepted / planned</small><strong>{requests.filter((request) => ["accepted", "planned"].includes(request.status)).length}</strong></div></article>
        </div>
        {!requests.length ? <p>No requirements yet. Choose Create requirement to start planning your event.</p> : <div className="planning-request-list">{requests.map((request) => <button className="planning-request-row" key={request.id} disabled={saving} aria-pressed={request.id === selectedId} onClick={() => { setSelectedId(request.id); setNotice(""); setError(""); }}><strong>{request.title}</strong><span>{request.reference} / {request.status === "quoted" && request.quotes[0]?.status === "sent" ? "Quotation available" : request.status.replaceAll("_", " ")}</span></button>)}</div>}
        {lastPage > 1 && <div className="d-flex gap-2 my-3"><button className="btn btn-outline-secondary" disabled={saving || page === 1} onClick={() => { setPage(page - 1); setSelectedId(""); }}>Previous</button><span>Page {page} of {lastPage}</span><button className="btn btn-outline-secondary" disabled={saving || page === lastPage} onClick={() => { setPage(page + 1); setSelectedId(""); }}>Next</button></div>}
        {selected && <article className="account-panel d-block request-detail-card">
          <div className="request-detail-header"><div><span className={`request-status status-${selected.status.replaceAll("_", "-")}`}>{selected.status === "quoted" && selected.quotes[0]?.status === "sent" ? "Quotation available" : selected.status.replaceAll("_", " ")}</span><h2>{selected.title}</h2><p>{selected.reference} · {selected.organization?.name || selected.organization_name}</p></div><div className="request-detail-budget"><small>Client budget</small><strong>{formatBudgetMoney(selected.budget_min_minor, selected.currency)}</strong><span>to {formatBudgetMoney(selected.budget_max_minor, selected.currency)}</span></div></div>
          <RequestProgress request={selected} />
          {latestQuote && <div className="latest-quote-summary"><div><small>Latest quotation</small><strong>{formatPlanningMoney(latestQuote.total_minor, latestQuote.currency)}</strong><span>Advance {formatPlanningMoney(latestQuote.advance_minor, latestQuote.currency)}</span></div><div><small>Agreed dates</small><strong>{new Date(latestQuote.starts_at).toLocaleDateString()}</strong><span>{new Date(latestQuote.ends_at).toLocaleDateString()}</span></div><div><small>Validity</small><strong>{new Date(latestQuote.expires_at).toLocaleDateString()}</strong><span>Version {latestQuote.version}</span></div></div>}
          {selected.conference && <div className="alert alert-info request-event-link"><AppIcon name="calendar-check" /><span><strong>{selected.conference.name}</strong> is now in {selected.conference.status} setup.</span><Link href={`/admin/conferences?organizationId=${encodeURIComponent(selected.conference.organization_id)}&conferenceId=${encodeURIComponent(selected.conference.id)}`}>Open event</Link></div>}
          <details className="request-brief-details"><summary>View requirement brief</summary><div><ClientRequestDetails request={selected} /></div></details>
          {selected.quotes.map((quote) => <QuotationSummary key={quote.id} quote={quote} />)}
          {companyAdmin && <RequestActions request={selected} saving={saving} onAction={companyAction} onDeleteQuote={(quoteId) => deleteQuote(selected, selected.quotes.find((quote) => quote.id === quoteId))} includeFinance={false} />}
          {companyAdmin && ["submitted", "reviewing", "changes_requested", "quoted", "declined"].includes(selected.status) && <section className="planning-quote-editor"><h3>Delete event request</h3><p className="text-secondary">Accepted or planned requests cannot be deleted.</p><button type="button" className="btn btn-outline-danger" disabled={saving} onClick={() => deleteRequest(selected)}>Delete request</button></section>}
          {companyAdmin && <RequestActions request={selected} saving={saving} onAction={companyAction} onDeleteQuote={(quoteId) => deleteQuote(selected, selected.quotes.find((quote) => quote.id === quoteId))} includeFinance={false} />}
          {selected.status === "quoted" && selected.quotes[0]?.status === "sent" && (new Date(selected.quotes[0].expires_at) > new Date()
            ? <ClientResponseForm key={selected.quotes[0].id} request={selected} saving={saving} onRespond={respond} />
            : <p className="alert alert-warning">This quotation has expired. Contact the event team for an updated quotation.</p>)}
        </article>}
      </>}
    </section></>;
  return <EventDashboardShell superAdmin={companyAdmin} disabled={saving}>
    {companyAdmin ? <div className="super-admin-layout"><AdminWorkspaceSidebar section="client-requests" /><div className="super-admin-main event-management-workspace">{content}</div></div> : content}
  </EventDashboardShell>;
}
