"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import ClientRequestDetails, { QuotationSummary } from "@/components/ClientRequestDetails";
import { api } from "@/services/api";
import { getApiError, getCurrentUser } from "@/services/auth";
import { eventRequestAction } from "@/services/client-planning";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import "../client-planning.css";

function ClientResponseForm({ request, saving, onRespond }) {
  const [decision, setDecision] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const quote = request.quotes[0];
  return <form className="planning-response mt-3" onSubmit={(event) => { event.preventDefault(); onRespond(request, { quote_id: quote.id, decision, notes, confirmed }); }}>
    <h3>Your decision on version {quote.version}</h3>
    <p>Read the quotation above, then choose your decision. Accepting does not make a payment.</p>
    <label className="d-block mb-3">Quotation decision<select className="form-select mt-2" required disabled={saving} value={decision} onChange={(event) => { setDecision(event.target.value); setConfirmed(false); }}><option value="">Choose your decision</option><option value="accepted">Accept quotation and agreed dates</option><option value="changes_requested">Request changes</option><option value="declined">Decline quotation</option></select></label>
    <label className="d-block mb-3">Comments / requested changes<textarea className="form-control mt-2" disabled={saving} required={decision === "changes_requested" || decision === "declined"} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    <label className="d-flex gap-2 mb-3"><input type="checkbox" disabled={saving} required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I have reviewed this quotation, its total, dates, advance and terms, and confirm my selected decision.</label>
    <button className="btn btn-primary" disabled={saving}>Send quotation decision</button>
  </form>;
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
      return api.get("/event-requests/mine", { params: { page } });
    }).then((response) => {
      if (!active || !response) return;
      setRequests(response.data.data); setLastPage(response.data.last_page); setLoaded(true);
    }).catch((failure) => {
      if (!active) return;
      if (failure.response?.status === 401) setUser(null);
      else setError(getApiError(failure));
      setLoaded(true);
    });
    return () => { active = false; };
  }, [page, revision, router]);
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
  const selected = requests.find((request) => request.id === selectedId);
  const companyAdmin = Boolean(user?.organizations?.some((organization) => organization.role === "conference-organizer"));
  const content = <>
    <div className="super-admin-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> My requirements & quotations</p><h1>My requirements & quotations</h1><p>Review quotations and decisions. After acceptance, Super Admin creates the private draft in the selected company workspace.</p></div></div>
    <section>
      {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" disabled={saving} onClick={() => { setError(""); setLoaded(false); setRevision((value) => value + 1); }}>Try again</button></div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
      {!loaded ? <p role="status">Loading your event requests...</p> : !user ? <div className="account-panel d-block"><h2>Create an account or sign in first</h2><p>Your requirements and quotations stay private. After signing in, open Create requirement from your dashboard.</p><Link className="btn btn-primary me-2" href="/login?redirect=%2Fadmin">Sign in</Link><Link className="btn btn-outline-secondary" href="/register?redirect=%2Fadmin">Create account</Link></div> : <>
        <Link className={`btn btn-primary mb-4${saving ? " disabled" : ""}`} href="/client-requirement" aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }}>Create requirement</Link>
        <h2 className="delegate-section-title">My event requests</h2>
        {requests.length > 0 && <p className="text-secondary">Select a request to see its details and quotations.</p>}
        {!requests.length ? <p>No requirements yet. Choose Create requirement to start planning your event.</p> : <div className="planning-request-list">{requests.map((request) => <button className="planning-request-row" key={request.id} disabled={saving} aria-pressed={request.id === selectedId} onClick={() => { setSelectedId(request.id); setNotice(""); setError(""); }}><strong>{request.title}</strong><span>{request.reference} / {request.status === "quoted" && request.quotes[0]?.status === "sent" ? "Quotation available" : request.status.replaceAll("_", " ")}</span></button>)}</div>}
        {lastPage > 1 && <div className="d-flex gap-2 my-3"><button className="btn btn-outline-secondary" disabled={saving || page === 1} onClick={() => { setPage(page - 1); setSelectedId(""); }}>Previous</button><span>Page {page} of {lastPage}</span><button className="btn btn-outline-secondary" disabled={saving || page === lastPage} onClick={() => { setPage(page + 1); setSelectedId(""); }}>Next</button></div>}
        {selected && <article className="account-panel d-block mt-4"><ClientRequestDetails request={selected} />
          {selected.quotes.map((quote) => <QuotationSummary key={quote.id} quote={quote} />)}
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
