"use client";
import RegistrationPricing from "@/components/RegistrationPricing";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import RegistrationIdentityFields, { emptyRegistrationIdentity } from "@/components/RegistrationIdentityFields";
import { api } from "@/services/api";
import { eventPath, getAllRecords, recordInvoiceTransaction } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { formatMinorMoney } from "@/services/money";
import "./onsite-counter.css";

export default function OnsiteRegistrationPage() {
  const scope = useAdminEventScope();
  return <CounterWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function CounterWorkspace({ scope }) {
  const [code, setCode] = useState("");
  const [counter, setCounter] = useState("");
  const [present, setPresent] = useState(false);
  const [visit, setVisit] = useState(null);
  const [categories, setCategories] = useState([]);
  const [profile, setProfile] = useState({ ...emptyRegistrationIdentity, delegate_category_id: "", professional_title: "", specialty: "", organization_name: "", phone: "" });
  const [consent, setConsent] = useState(false);
  const [method, setMethod] = useState("verbal");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [payment, setPayment] = useState({ method: "cash", reference: "", notes: "", confirmed: false });
  const canView = scope.can("onsite.view");
  const base = eventPath(scope.teamId, scope.eventId);
  useEffect(() => {
    if (!scope.eventId || !canView) return;
    let active = true;
    getAllRecords(`${base}/delegate-categories`).then((rows) => { if (active) setCategories(rows.filter((row) => row.is_active)); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, scope.eventId, canView]);
  useEffect(() => {
    if (!scope.eventId || scope.loading || !canView) return;
    const query = new URLSearchParams(window.location.search);
    if (query.get("organizationId") !== scope.teamId || query.get("conferenceId") !== scope.eventId || !query.get("visitId")) return;
    let active = true;
    api.get(`${base}/onsite-visits/${encodeURIComponent(query.get("visitId"))}`).then(({ data }) => { if (active) setVisit(data.data); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, scope.teamId, scope.eventId, scope.loading, canView]);
  function visitUrl(id) {
    const url = new URL(window.location.href);
    url.searchParams.set("organizationId", scope.teamId); url.searchParams.set("conferenceId", scope.eventId);
    if (id) url.searchParams.set("visitId", id);
    else url.searchParams.delete("visitId");
    window.history.replaceState(window.history.state, "", url);
  }
  async function perform(action) {
    setBusy(true); setError(""); setNotice("");
    try { await action(); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  async function refresh() {
    const response = await api.get(`${base}/onsite-visits/${visit.id}`);
    setVisit(response.data.data);
  }
  const registration = visit?.registration;
  const invoice = registration?.invoice;
  const event = scope.events.find((item) => item.id === scope.eventId);
  return <main className="workspace-page onsite-counter-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-onsite-registration">Attendee counter code</Link></header>
    <section className="workspace-content container"><h1>Onsite registration counter</h1>
      <p>Live-event desk only. Verify the attendee account with their own one-time code while they are present; never select an account by email alone. Record explicit consent, submit, then approve with dedicated permissions. Payment clearance follows the saved policy. This counter never charges cards or transfers funds.</p>
      <AdminEventScope scope={scope} disabled={busy || Boolean(visit)} />
      {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
      {scope.teamId && !scope.loading && !canView && <p role="alert">You need Onsite counter permission for this team.</p>}
      {canView && !visit && <form className="account-panel d-block" onSubmit={(e) => { e.preventDefault(); perform(async () => {
        const response = await api.post(`${base}/onsite-visits/claim`, { code: code.trim(), counter_reference: counter, attendee_present: present });
        setVisit(response.data.data); visitUrl(response.data.data.id); setCode(""); setConsent(false); setNotice("Account verified for this desk. Review details and obtain consent before submitting.");
      }); }}><fieldset disabled={busy || scope.loading || !scope.eventId}><legend>Verify attendee at desk</legend>
        <label className="d-block mb-3">Counter / desk reference<input className="form-control" required maxLength={100} value={counter} onChange={(e) => setCounter(e.target.value)} /></label>
        <label className="d-block mb-3">Attendee one-time counter code<input className="form-control" autoComplete="off" required minLength={64} maxLength={64} value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={present} onChange={(e) => setPresent(e.target.checked)} />The attendee is present and has supplied their own account code.</label>
        <button className="btn btn-primary" disabled={!present}>Verify account & open desk visit</button>
      </fieldset></form>}
      {visit && <><section className="account-panel d-block mt-4"><h2>{visit.attendee_name}</h2><p>Desk {visit.counter_reference} / verified visit expires {new Date(visit.desk_expires_at).toLocaleString()}</p>
        <button type="button" className="btn btn-outline-secondary me-2" disabled={busy} onClick={() => perform(refresh)}>Refresh saved status</button>
        <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => { visitUrl(null); setVisit(null); setProfile({ ...emptyRegistrationIdentity, delegate_category_id: "", professional_title: "", specialty: "", organization_name: "", phone: "" }); setPresent(false); setReference(""); setConsent(false); setPayment({ method: "cash", reference: "", notes: "", confirmed: false }); }}>Next attendee</button>
      </section>
      {!registration && scope.can("onsite.register") && <form className="account-panel d-block mt-4" onSubmit={(e) => { e.preventDefault(); perform(async () => {
        const response = await api.post(`${base}/onsite-visits/${visit.id}/registration`, { ...profile, consent_accepted: consent, attendee_present: present, consent_method: method, consent_reference: reference });
        setVisit(response.data.data); setProfile({ ...profile, identity_number: "" }); setNotice("Attendee consent recorded and onsite application submitted. Approval and payment are separate.");
      }); }}><fieldset disabled={busy}><legend>Attendee-reviewed registration details</legend>
        <label className="d-block mb-3">Delegate category<select required className="form-select" value={profile.delegate_category_id} onChange={(e) => setProfile({ ...profile, delegate_category_id: e.target.value })}><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name} / {formatMinorMoney(category.current_fee_minor, event?.currency || "PKR")} ({category.current_pricing_phase})</option>)}</select></label>
        {categories.find((category) => category.id === profile.delegate_category_id) && <RegistrationPricing category={categories.find((category) => category.id === profile.delegate_category_id)} timezone={event.timezone} />}
        {Object.entries({ professional_title: ["Professional title", 120], specialty: ["Specialty", 150], organization_name: ["Hospital / institution", 180], phone: ["Phone", 32] }).map(([key, [label, max]]) => <label className="d-block mb-3" key={key}>{label} (optional)<input className="form-control" maxLength={max} value={profile[key]} onChange={(e) => setProfile({ ...profile, [key]: e.target.value })} /></label>)}
        <RegistrationIdentityFields value={profile} onChange={setProfile} disabled={busy} />
        <label className="d-block mb-3">Consent method<select className="form-select" value={method} onChange={(e) => setMethod(e.target.value)}><option value="verbal">Explicit verbal consent</option><option value="written">Written consent obtained at desk</option></select></label>
        <label className="d-block mb-3">Consent record reference<input className="form-control" required maxLength={150} value={reference} onChange={(e) => setReference(e.target.value)} /></label>
        <p>Attendee statement: I consent to submitting my conference registration with these reviewed details. A counter code alone is not consent. For written consent, keep the original record securely outside this application; do not enter private identity/patient information in references.</p>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={present} onChange={(e) => setPresent(e.target.checked)} />The verified attendee is still present at this desk.</label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />I attest the attendee is present, reviewed these details and explicitly gave the registration consent above.</label>
        <button className="btn btn-primary" disabled={!consent || !present}>Record consent & submit onsite application</button>
      </fieldset></form>}
      {!registration && !scope.can("onsite.register") && <p>You can verify accounts but need Submit onsite registrations permission to register this attendee.</p>}
      {registration && <section className="account-panel d-block mt-4"><h2>Saved registration</h2><p>{registration.registration_number} / {registration.status} / {registration.source}</p>
        {visit.consent_recorded_at && <p>Consent: {visit.consent_method} / {visit.consent_reference} / {new Date(visit.consent_recorded_at).toLocaleString()}</p>}
        <p>{registration.requires_payment ? "Verified full payment is required for this registration's pass (free invoices are automatically settled)." : "This registration's saved policy allows entry without payment. An open invoice is not proof of payment."}</p>
        {registration.status === "submitted" && scope.can("onsite.approve") && <button className="btn btn-primary" disabled={busy} onClick={() => { if (window.confirm(`Approve ${visit.attendee_name}'s verified application?`)) perform(async () => {
          const response = await api.post(`${base}/onsite-visits/${visit.id}/approve`, { confirmed: true, decision_notes: `Reviewed at onsite desk ${visit.counter_reference}` });
          setVisit(response.data.data); setNotice("Registration approved. Pass activation follows its saved payment-clearance policy.");
        }); }}>Approve verified desk application</button>}
        {invoice && <><p>Invoice {invoice.invoice_number} / {invoice.status} / {formatMinorMoney(invoice.total_minor, invoice.currency)}</p>
          {invoice.corporate_bill && <p>Managed by company bill {invoice.corporate_bill.invoice_number}; do not collect separately.</p>}
          {registration.pass_id && invoice.status !== "refunded" && invoice.status !== "void" && <Link className="btn btn-outline-primary" href={`/passes/${registration.pass_id}`}>Open badge / QR print view</Link>}
        </>}
      </section>}
      {invoice?.status === "open" && invoice.total_minor > 0 && !invoice.corporate_bill && scope.can("payments.view") && scope.can("payments.manage") && <form className="account-panel d-block mt-4" onSubmit={(e) => { e.preventDefault(); if (!window.confirm(`Record verified full received payment of ${formatMinorMoney(invoice.total_minor, invoice.currency)}?`)) return; perform(async () => {
        await recordInvoiceTransaction(scope.teamId, scope.eventId, invoice, "payment", payment); await refresh(); setPayment({ method: "cash", reference: "", notes: "", confirmed: false }); setNotice("Verified payment saved. Check the badge view; existing revocations remain in force.");
      }); }}><fieldset disabled={busy}><legend>Verify full received payment</legend><p>Independently verify funds first. This records a receipt, not a charge or transfer. Requires separate finance permissions.</p>
        <label className="d-block mb-3">Payment method<select className="form-select" value={payment.method} onChange={(e) => setPayment({ ...payment, method: e.target.value })}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="external_card">Card paid outside system</option></select></label>
        <label className="d-block mb-3">Receipt reference<input required className="form-control" maxLength={150} value={payment.reference} onChange={(e) => setPayment({ ...payment, reference: e.target.value })} /></label>
        <label className="d-block mb-3">Payment verification notes<textarea required className="form-control" maxLength={2000} value={payment.notes} onChange={(e) => setPayment({ ...payment, notes: e.target.value })} /></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={payment.confirmed} onChange={(e) => setPayment({ ...payment, confirmed: e.target.checked })} />I independently verified the exact full amount received.</label>
        <button className="btn btn-primary">Record verified payment</button>
      </fieldset></form>}
      {!!visit?.payment_transactions.length && invoice && <section className="onsite-receipt account-panel d-block mt-4" aria-label="Printable recorded payment receipt">
        <h2>Recorded payment receipt</h2><p>{event?.name} / desk {visit.counter_reference}</p>
        <p>{visit.attendee_name} / {registration.registration_number} / {invoice.invoice_number}</p>
        <p>Current invoice status: {invoice.status} / total {formatMinorMoney(invoice.total_minor, invoice.currency)}</p>
        {visit.payment_transactions.map((transaction) => <p key={`${transaction.kind}:${transaction.reference}`}>{transaction.kind}: {formatMinorMoney(transaction.amount_minor, transaction.currency)} / {transaction.method} / {transaction.reference} / {new Date(transaction.recorded_at).toLocaleString()}</p>)}
        <p>This receipt records verified transactions only. It is not a new charge, a bank-issued confirmation or gate entry.</p>
        <button type="button" className="btn btn-outline-secondary onsite-receipt-print" onClick={() => window.print()}>Print receipt / Save PDF</button>
      </section>}
      </>}
    </section></main>;
}
