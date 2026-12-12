"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ClientRequestDetails, { QuotationSummary } from "@/components/ClientRequestDetails";
import RequestEventSetup from "@/components/RequestEventSetup";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { getOrganizations } from "@/services/conferences";
import { deleteEventQuote, eventRequestAction, formatPlanningMoney, localDateInput, moneyToMinor, quotePayload } from "@/services/client-planning";
import "@/app/client-planning.css";

function QuoteEditor({ request, saving, onSave }) {
  const previous = request.quotes[0];
  const [form, setForm] = useState({
    items: previous ? previous.items.map((item) => ({ description: item.description, quantity: item.quantity, unit_amount: (item.unit_amount_minor / 100).toFixed(2) })) : [{ description: "", quantity: 1, unit_amount: "" }],
    advance: previous ? (previous.advance_minor / 100).toFixed(2) : "0",
    terms: previous?.terms || "", starts_at: localDateInput(previous?.starts_at || request.preferred_starts_at),
    ends_at: localDateInput(previous?.ends_at || request.preferred_ends_at), timezone: previous?.timezone || request.timezone, expires_at: "",
  });
  const [validationError, setValidationError] = useState("");
  const update = (key, value) => { setValidationError(""); setForm({ ...form, [key]: value }); };
  const updateLine = (index, key, value) => update("items", form.items.map((item, i) => i === index ? { ...item, [key]: value } : item));
  function submit(event) {
    event.preventDefault();
    setValidationError("");
    let payload;
    try { payload = quotePayload(form, request.currency); }
    catch (failure) { setValidationError(failure.message); return; }
    onSave(payload);
  }
  return <form className="planning-quote-editor" onSubmit={submit}>
    <h3>{previous ? "Send a revised quotation" : "Prepare quotation"}</h3>
    <p className="text-secondary">Use {request.currency}. Include service costs and a separate management-fee line if applicable. Totals are calculated by the server; sent quotations cannot be edited, and a new version replaces the previous offer.</p>
    {validationError && <div className="alert alert-danger" role="alert">{validationError}</div>}
    <fieldset disabled={saving}><legend className="visually-hidden">Quotation details</legend>
      {form.items.map((item, index) => <div className="planning-quote-line" key={index}>
        <label>Service / cost {index + 1}<input className="form-control mt-2" required maxLength={200} value={item.description} onChange={(event) => updateLine(index, "description", event.target.value)} /></label>
        <label>Quantity {index + 1}<input className="form-control mt-2" required type="number" min={1} max={10000000} value={item.quantity} onChange={(event) => updateLine(index, "quantity", event.target.value)} /></label>
        <label>Unit price {index + 1} ({request.currency})<input className="form-control mt-2" required inputMode="decimal" value={item.unit_amount} onChange={(event) => updateLine(index, "unit_amount", event.target.value)} /></label>
        <button type="button" className="btn btn-outline-danger" disabled={form.items.length === 1} aria-label={`Remove cost line ${index + 1}`} onClick={() => update("items", form.items.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button className="btn btn-outline-secondary mb-4" type="button" disabled={form.items.length >= 50} onClick={() => update("items", [...form.items, { description: "", quantity: 1, unit_amount: "" }])}>Add cost line</button>
      <div className="row g-3">
        <label className="col-md-6">Agreed event start<input className="form-control mt-2" type="datetime-local" required value={form.starts_at} onChange={(event) => update("starts_at", event.target.value)} /></label>
        <label className="col-md-6">Agreed event end<input className="form-control mt-2" type="datetime-local" required value={form.ends_at} onChange={(event) => update("ends_at", event.target.value)} /></label>
        <p className="small text-secondary mb-0">Date inputs use your browser timezone; event display uses the timezone below.</p>
        <label className="col-md-4">Display timezone<input className="form-control mt-2" required value={form.timezone} onChange={(event) => update("timezone", event.target.value)} /></label>
        <label className="col-md-4">Quotation valid until<input className="form-control mt-2" type="datetime-local" required aria-describedby="quote-expiry-help" value={form.expires_at} onChange={(event) => update("expires_at", event.target.value)} /><small id="quote-expiry-help" className="d-block text-secondary mt-1">Choose a future date and time before the event starts.</small></label>
        <label className="col-md-4">Advance agreed ({request.currency})<input className="form-control mt-2" required inputMode="decimal" value={form.advance} onChange={(event) => update("advance", event.target.value)} /></label>
        <label className="col-12">Scope, exclusions & payment terms<textarea className="form-control mt-2" required maxLength={5000} rows={4} value={form.terms} onChange={(event) => update("terms", event.target.value)} /></label>
      </div>
      <button className="btn btn-primary mt-3">Send quotation to client</button>
    </fieldset>
  </form>;
}

export function RequestActions({ request, saving, onAction, onDeleteQuote, includeFinance = true }) {
  const [notes, setNotes] = useState(request.review_notes || "");
  const [ledger, setLedger] = useState({ kind: "client_payment", description: "", amount: "", reference: "", notes: "", confirmed: false });
  const accepted = request.quotes.find((quote) => quote.status === "accepted");
  const receipts = request.ledger_entries?.filter((entry) => entry.kind === "client_payment").reduce((total, entry) => total + entry.amount_minor, 0) || 0;
  const expenses = request.ledger_entries?.filter((entry) => entry.kind === "expense").reduce((total, entry) => total + entry.amount_minor, 0) || 0;
  return <>
    {["submitted", "reviewing", "changes_requested"].includes(request.status) && <form className="planning-quote-editor" onSubmit={(event) => { event.preventDefault(); onAction("review", { notes }); }}>
      <h3>Requirements discussion</h3><label className="d-block">Notes shared with the client<textarea className="form-control mt-2" required maxLength={5000} value={notes} disabled={saving} onChange={(event) => setNotes(event.target.value)} /></label><button className="btn btn-outline-secondary mt-3" disabled={saving}>Save review notes</button>
    </form>}
    {["submitted", "reviewing", "changes_requested"].includes(request.status) && <QuoteEditor key={request.quotes[0]?.id || request.id} request={request} saving={saving} onSave={(payload) => onAction("quote", payload)} />}
    {request.quotes?.some((quote) => ["sent", "superseded"].includes(quote.status)) && <section className="planning-quote-editor"><h3>Delete incorrect quotation</h3><p className="text-secondary">Accepted or declined quotations cannot be deleted.</p>{request.quotes.filter((quote) => ["sent", "superseded"].includes(quote.status)).map((quote) => <button type="button" key={quote.id} className="btn btn-outline-danger me-2 mb-2" disabled={saving} onClick={() => onDeleteQuote?.(quote.id)}>Delete version {quote.version}</button>)}</section>}
    {request.status === "quoted" && <details className="mt-3"><summary>Send a revised quotation</summary><QuoteEditor key={request.quotes[0]?.id || request.id} request={request} saving={saving} onSave={(payload) => onAction("quote", payload)} /></details>}
    {includeFinance && accepted && ["accepted", "planned"].includes(request.status) && <section className="planning-quote-editor"><h3>Client budget & actual costs</h3>
      <div className="planning-summary">
        <p>Quoted total<br /><strong>{formatPlanningMoney(accepted.total_minor, accepted.currency)}</strong></p>
        <p>Client receipts<br /><strong>{formatPlanningMoney(receipts, accepted.currency)}</strong></p>
        <p>Client balance<br /><strong>{formatPlanningMoney(accepted.total_minor - receipts, accepted.currency)}</strong></p>
        <p>Actual expenses<br /><strong>{formatPlanningMoney(expenses, accepted.currency)}</strong></p>
        <p>Quoted total less actual costs (not collected profit)<br /><strong>{formatPlanningMoney(accepted.total_minor - expenses, accepted.currency)}</strong></p>
        <p>Advance still due<br /><strong>{formatPlanningMoney(Math.max(0, accepted.advance_minor - receipts), accepted.currency)}</strong></p>
      </div>
      <p className="text-secondary">Record only verified receipts or actual expenses. No funds are charged or transferred. These records are separate from delegate registration invoices. Expenses are internal and are not shown to the client.</p>
      <form onSubmit={async (event) => {
        event.preventDefault();
        if (await onAction("ledger", () => ({ ...ledger, amount_minor: moneyToMinor(ledger.amount), currency: accepted.currency }))) setLedger({ ...ledger, description: "", amount: "", reference: "", notes: "", confirmed: false });
      }}>
        <div className="row g-3">
          <label className="col-md-6">Record type<select className="form-select mt-2" disabled={saving} value={ledger.kind} onChange={(event) => setLedger({ ...ledger, kind: event.target.value, confirmed: false })}><option value="client_payment">Verified client payment received</option><option value="expense">Actual event expense</option></select></label>
          <label className="col-md-6">Description<input className="form-control mt-2" required disabled={saving} maxLength={200} value={ledger.description} onChange={(event) => setLedger({ ...ledger, description: event.target.value })} /></label>
          <label className="col-md-6">Amount ({accepted.currency})<input className="form-control mt-2" required disabled={saving} inputMode="decimal" value={ledger.amount} onChange={(event) => setLedger({ ...ledger, amount: event.target.value })} /></label>
          <label className="col-md-6">Receipt / expense reference<input className="form-control mt-2" required disabled={saving} maxLength={150} value={ledger.reference} onChange={(event) => setLedger({ ...ledger, reference: event.target.value })} /></label>
          <label className="col-12">Verification notes<textarea className="form-control mt-2" required disabled={saving} maxLength={2000} value={ledger.notes} onChange={(event) => setLedger({ ...ledger, notes: event.target.value })} /></label>
        </div>
        <label className="d-flex gap-2 my-3"><input type="checkbox" required disabled={saving} checked={ledger.confirmed} onChange={(event) => setLedger({ ...ledger, confirmed: event.target.checked })} />I independently verified this client receipt or actual expense.</label>
        <button className="btn btn-outline-secondary" disabled={saving}>Record verified entry</button>
      </form>
      <ul className="mt-4">{request.ledger_entries?.map((entry) => <li key={entry.id}>{entry.kind}: {entry.description} - {formatPlanningMoney(entry.amount_minor, entry.currency)} / {entry.reference}</li>)}</ul>
    </section>}
    {["accepted", "planned"].includes(request.status) && <RequestEventSetup request={request} saving={saving} onAction={onAction} />}
  </>;
}

export default function ManageClientRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [status, setStatus] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [organizations, setOrganizations] = useState([]);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    getOrganizations().then((rows) => {
      if (active) setOrganizations(rows.filter((organization) => organization.status === "active"));
    }).catch((failure) => {
      if (active) setError(getApiError(failure));
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    api.get("/admin/event-requests", { params: { page, ...(status ? { status } : {}), ...(organizationId ? { organization_id: organizationId } : {}) } })
      .then((response) => {
        if (!active) return;
        setRequests(response.data.data); setLastPage(response.data.last_page); setLoaded(true);
      }).catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(true); } });
    return () => { active = false; };
  }, [page, status, organizationId, revision]);
  async function deleteQuote(quoteId) {
    if (!window.confirm("Delete this quotation version? This cannot be undone and accepted or declined quotations are protected.")) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const updated = await deleteEventQuote(selectedId, quoteId);
      setRequests((current) => current.map((request) => request.id === updated.id ? updated : request));
      setNotice("Quotation deleted. The client has been notified.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  async function action(kind, payload) {
    if (["quote", "convert", "ledger"].includes(kind) && !window.confirm(kind === "convert" ? "Create one private draft event from this client's accepted quotation?" : kind === "quote" ? "Send this quotation version to the client? They must explicitly approve it." : "Record this independently verified client receipt or expense?")) return false;
    setSaving(true); setError(""); setNotice("");
    try {
      const updated = await eventRequestAction(selectedId, kind, typeof payload === "function" ? payload() : payload);
      setRequests((current) => current.map((request) => request.id === updated.id ? updated : request));
      setNotice(kind === "quote" ? "Quotation sent. The client can review it in My requirements & quotations." : kind === "convert" ? "Private draft event created. Complete venue, program and registration setup before publishing." : "Review notes saved and shared with the client.");
      return true;
    } catch (failure) { setError(failure.response ? getApiError(failure) : failure.message); return false; }
    finally { setSaving(false); }
  }
  const selected = requests.find((request) => request.id === selectedId);
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/event-requests">My client requests</Link></header><section className="workspace-content container">
    <h1>Client requests & quotations</h1><p className="text-secondary">Review each requirement, discuss the details and send a quotation for the client&apos;s decision.</p>
    {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" disabled={saving} onClick={() => { setError(""); setLoaded(false); setRevision((value) => value + 1); }}>Try again</button></div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
    <div className="row g-3 mb-4">
      <label className="col-md-6">Request stage<select className="form-select mt-2" disabled={saving} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelectedId(""); setLoaded(false); setError(""); }}><option value="">All requests</option>{["submitted", "reviewing", "quoted", "changes_requested", "accepted", "declined", "planned"].map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
      <label className="col-md-6">Company<select className="form-select mt-2" disabled={saving} value={organizationId} onChange={(event) => { setOrganizationId(event.target.value); setPage(1); setSelectedId(""); setLoaded(false); setError(""); }}><option value="">All companies & queues</option><option value="unassigned">Unassigned / platform queue</option>{organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label>
    </div>
    {!loaded ? <p role="status">Loading client requests...</p> : !error && !requests.length ? <p>No requests in this view. Clients can submit their requirements using Organize an event.</p> : <div className="planning-request-list">{requests.map((request) => <button key={request.id} className="planning-request-row" aria-pressed={request.id === selectedId} disabled={saving} onClick={() => { setSelectedId(request.id); setError(""); setNotice(""); }}><strong>{request.title} / {request.client.name}</strong><span>{request.reference} / {request.status}</span></button>)}</div>}
    {lastPage > 1 && <div className="d-flex gap-2 mt-3"><button className="btn btn-outline-secondary" disabled={saving || page === 1} onClick={() => { setPage(page - 1); setSelectedId(""); setLoaded(false); }}>Previous</button><span>Page {page} of {lastPage}</span><button className="btn btn-outline-secondary" disabled={saving || page === lastPage} onClick={() => { setPage(page + 1); setSelectedId(""); setLoaded(false); }}>Next</button></div>}
    {selected && <article className="account-panel d-block mt-4"><ClientRequestDetails request={selected} />
      {selected.quotes.map((quote) => <QuotationSummary key={quote.id} quote={quote} />)}
      <RequestActions key={selected.id} request={selected} saving={saving} onAction={action} onDeleteQuote={deleteQuote} includeFinance={false} />
    </article>}
  </section></main>;
}
