"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { formatMinorMoney as money } from "@/services/money";

const costCategories = [
  ["venue", "Venue"],
  ["promotion", "Promotion"],
  ["setup", "Setup / production"],
  ["staff", "Staff"],
  ["equipment", "Equipment"],
  ["hospitality", "Hospitality"],
  ["transport", "Transport"],
  ["other", "Other"],
];

function localDateToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function emptyCostForm() {
  return {
    source: "sponsor", booking_id: "", category: "other", description: "", vendor_name: "",
    amount_minor: "", currency: "", incurred_on: localDateToday(), reference: "", notes: "", confirmed: false,
  };
}

export default function BookingFinance({ base = "", canManage = false, canRefund = false, canManageCosts = false, source = "" }) {
  const [data, setData] = useState(null);
  const [costs, setCosts] = useState(null);
  const [costPage, setCostPage] = useState(1);
  const [costMeta, setCostMeta] = useState(null);
  const [bookingOptions, setBookingOptions] = useState({ sponsor: [], stall: [] });
  const [costForm, setCostForm] = useState(emptyCostForm);
  const [selected, setSelected] = useState(null);
  const [kind, setKind] = useState("payment");
  const [form, setForm] = useState({ method: "bank_transfer", reference: "", notes: "", confirmed: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const financeRequest = api.get(base ? `${base}/booking-invoices` : "/booking-invoices/mine");
    const costsRequest = base ? api.get(`${base}/booking-costs`, { params: { page: costPage, per_page: 50 } }) : Promise.resolve(null);
    Promise.all([financeRequest, costsRequest]).then(([financeResponse, costsResponse]) => {
      if (!active) return;
      setData(base ? financeResponse.data.data : { invoices: financeResponse.data.data });
      if (costsResponse) {
        setCosts(costsResponse.data.data);
        setCostMeta(costsResponse.data.meta);
        setBookingOptions(costsResponse.data.booking_options);
      }
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, costPage, revision]);
  async function act(work, message) {
    setBusy(true); setError(""); setNotice("");
    try { await work(); setRevision((value) => value + 1); setNotice(message); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  function open(invoice, action) {
    setSelected(invoice); setKind(action); setForm({ method: "bank_transfer", reference: "", notes: "", confirmed: false }); setNotice(""); setError("");
  }
  function submit(e) {
    e.preventDefault();
    act(async () => {
      await api.post(`${base}/booking-invoices/${selected.id}/${kind}`, { ...form, amount_minor: selected.total_minor, currency: selected.currency });
      setSelected(null);
    }, `${kind === "payment" ? "Verified full payment" : "Completed full refund"} recorded. Booking approval, attendee QR and exhibitor access rules are unchanged.`);
  }
  function recordCost(event) {
    event.preventDefault();
    act(async () => {
      await api.post(`${base}/booking-costs`, { ...costForm, booking_id: costForm.booking_id || null, amount_minor: Number(costForm.amount_minor) });
      setCostForm(emptyCostForm());
      if (costPage !== 1) setCostPage(1);
    }, "Actual sponsor/exhibition cost recorded. No payment or booking status was changed.");
  }
  async function voidCost(cost) {
    const reason = window.prompt(`Why are you voiding this recorded cost? ${cost.description}`);
    if (reason === null) return;
    if (reason.trim().length < 10) {
      setError("Enter a void reason of at least 10 characters.");
      return;
    }
    await act(
      () => api.post(`${base}/booking-costs/${encodeURIComponent(cost.id)}/void`, { reason: reason.trim(), confirmed: true }),
      "Cost voided with an audit reason; its historical record was retained.",
    );
  }
  const invoices = data?.invoices.filter((invoice) => !source || (source === "sponsor" ? invoice.sponsor_booking_id : invoice.stall_booking_id));
  return <section className="account-panel d-block my-4 text-break"><h2 className="h4">Sponsor & stall booking invoices</h2>
    <p>These are separate from attendee/company registration invoices. New booking approval creates an invoice from the saved fee; older approved bookings need explicit billing. Approval is not payment. Zero fees settle without a transaction. Online charging is not integrated.</p>
    {base && <p>Record only independently verified full received payment or independently completed full refund. No transfer is performed here. Refunds require event start not reached and, for stalls, resolved pending/current allocations. Financial status does not gate booking, staff, branding, leads or attendee QR.</p>}
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!data ? !error && <p role="status">Loading booking finance...</p> : <>
      {data.summary?.filter((row) => !source || row.source === source).map((row) => <p key={`${row.source}:${row.currency}`}><strong>{row.source} / {row.currency}</strong>: Approved quote {money(row.approved_quoted_minor, row.currency)} / Invoiced {money(row.invoiced_minor, row.currency)} / Unbilled {money(row.unbilled_minor, row.currency)} / Received {money(row.received_minor, row.currency)} / Refunded {money(row.refunded_minor, row.currency)} / Net received {money(row.net_received_minor, row.currency)} / Costs {money(row.recorded_cost_minor, row.currency)} / Received after costs {money(row.net_after_recorded_costs_minor, row.currency)} / Outstanding {money(row.outstanding_minor, row.currency)}</p>)}
      {base && <p className="small">Currencies are never combined. Received after costs is recorded net cash less entered actual costs, not a complete event profit/loss or accounting statement.</p>}
      {base && canManage && Object.entries(data.legacy_bookings).map(([type, bookings]) => <div key={type}>{bookings.map((booking) => <p key={booking.id}>{type} / {booking.company_name} / {money(booking.fee_minor, booking.currency)} <button className="btn btn-outline-primary btn-sm" disabled={busy} onClick={() => {
        if (window.confirm(`Issue the saved ${type} booking invoice for ${booking.company_name}? No payment will be recorded.`)) act(() => api.post(`${base}/booking-invoices`, { source: type, booking_id: booking.id, confirmed: true }), "Legacy booking invoiced from its saved price. No money transaction created.");
      }}>Issue saved booking invoice</button></p>)}</div>)}
      {selected && <form className="border p-3 my-3" onSubmit={submit}><fieldset disabled={busy}><legend className="h5">Record booking {kind}: {selected.number}</legend><p>{selected.company_snapshot} / {money(selected.total_minor, selected.currency)}</p>
        <label className="d-block mb-2">Booking payment method<select className="form-select" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="external_card">Externally verified card</option></select></label>
        <label className="d-block mb-2">Booking receipt reference<input className="form-control" required maxLength={150} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></label>
        <label className="d-block mb-2">Booking verification notes<textarea className="form-control" required maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
        <label className="d-flex gap-2 mb-3"><input required type="checkbox" checked={form.confirmed} onChange={(e) => setForm({ ...form, confirmed: e.target.checked })} />I independently verified the full {kind === "payment" ? "received payment" : "completed refund"}; this records it without transferring money.</label><button className="btn btn-primary">Save booking {kind}</button><button className="btn btn-outline-secondary ms-2" type="button" onClick={() => setSelected(null)}>Cancel booking transaction</button>
      </fieldset></form>}
      {!invoices.length ? <p>No booking invoices yet.</p> : invoices.map((invoice) => <article className="border-bottom py-3" key={invoice.id}><h3 className="h5">{invoice.number} / {invoice.company_snapshot}</h3><p>{invoice.description} / {money(invoice.total_minor, invoice.currency)} / {invoice.status}</p>
        {invoice.transactions.map((transaction) => <p key={transaction.id}>{transaction.kind}: {money(transaction.amount_minor, transaction.currency)} / {transaction.method} / {transaction.reference} / {new Date(transaction.created_at).toLocaleString()}</p>)}
        {base && invoice.total_minor > 0 && !selected && <>{invoice.status === "open" && canManage && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => open(invoice, "payment")}>Verify booking payment {invoice.number}</button>}{invoice.status === "paid" && canRefund && <button className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => open(invoice, "refund")}>Record booking refund {invoice.number}</button>}</>}
      </article>)}
      {base && <section className="border-top pt-4 mt-4">
        <h3 className="h4">Sponsor & exhibition actual costs</h3>
        <p>Record expenses already incurred, not estimates. Costs are grouped by sponsor/stall and currency; optional booking links preserve attribution. No currency conversion, payment transfer, or booking/attendee status change occurs. Entries cannot be edited or deleted; corrections use a reasoned void and a new record.</p>
        {canManageCosts && <form className="account-panel d-block mb-4" onSubmit={recordCost}>
          <fieldset disabled={busy}><legend className="h5">Record actual cost</legend>
            <label className="d-block mb-2">Cost applies to<select className="form-select" value={costForm.source} onChange={(event) => setCostForm({ ...costForm, source: event.target.value, booking_id: "" })}><option value="sponsor">Sponsor</option><option value="stall">Exhibition stall</option></select></label>
            <label className="d-block mb-2">Specific booking (optional)<select className="form-select" value={costForm.booking_id} onChange={(event) => setCostForm({ ...costForm, booking_id: event.target.value })}><option value="">Shared {costForm.source} costs</option>{bookingOptions[costForm.source]?.map((booking) => <option value={booking.id} key={booking.id}>{booking.company_name} — {booking.status} — {booking.currency}</option>)}</select></label>
            <label className="d-block mb-2">Category<select className="form-select" value={costForm.category} onChange={(event) => setCostForm({ ...costForm, category: event.target.value })}>{costCategories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="d-block mb-2">Description<input className="form-control" required maxLength={255} value={costForm.description} onChange={(event) => setCostForm({ ...costForm, description: event.target.value })} /></label>
            <label className="d-block mb-2">Vendor / payee (optional)<input className="form-control" maxLength={180} value={costForm.vendor_name} onChange={(event) => setCostForm({ ...costForm, vendor_name: event.target.value })} /></label>
            <div className="row"><label className="col-md-5 d-block mb-2">Amount in minor units<input className="form-control" required type="number" min="1" max="100000000000" step="1" value={costForm.amount_minor} onChange={(event) => setCostForm({ ...costForm, amount_minor: event.target.value })} /></label>
              <label className="col-md-3 d-block mb-2">Currency<input className="form-control text-uppercase" required minLength="3" maxLength="3" pattern="[A-Z]{3}" value={costForm.currency} onChange={(event) => setCostForm({ ...costForm, currency: event.target.value.toUpperCase() })} /></label>
              <label className="col-md-4 d-block mb-2">Date incurred<input className="form-control" required type="date" max={localDateToday()} value={costForm.incurred_on} onChange={(event) => setCostForm({ ...costForm, incurred_on: event.target.value })} /></label></div>
            <label className="d-block mb-2">Receipt / reference (optional)<input className="form-control" maxLength={150} value={costForm.reference} onChange={(event) => setCostForm({ ...costForm, reference: event.target.value })} /></label>
            <label className="d-block mb-2">Notes (optional)<textarea className="form-control" maxLength={2000} value={costForm.notes} onChange={(event) => setCostForm({ ...costForm, notes: event.target.value })} /></label>
            <label className="d-flex gap-2 mb-3"><input required type="checkbox" checked={costForm.confirmed} onChange={(event) => setCostForm({ ...costForm, confirmed: event.target.checked })} />I confirm this is an actual cost already incurred, not an estimate.</label>
            <button className="btn btn-primary">Record actual cost</button>
          </fieldset>
        </form>}
        {!canManageCosts && <p className="small">You can view costs; the Record and void sponsor/exhibition costs permission is required to change this ledger.</p>}
        {costs === null ? <p role="status">Loading cost records...</p> : !costs.length ? <p>No actual sponsor or exhibition costs have been recorded.</p> :
          <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Source / booking</th><th>Expense</th><th>Amount</th><th>Incurred</th><th>Recorded / status</th><th>Action</th></tr></thead><tbody>
            {costs.map((cost) => <tr key={cost.id}><td>{cost.source}{cost.booking_company && <><br />{cost.booking_company}</>}</td><td>{cost.category}: {cost.description}{cost.vendor_name && <><br />Vendor: {cost.vendor_name}</>}{cost.reference && <><br />Reference: {cost.reference}</>}{cost.notes && <><br />{cost.notes}</>}</td><td>{money(cost.amount_minor, cost.currency)}</td><td>{cost.incurred_on}</td>
              <td>{cost.voided_at ? <>Voided: {cost.void_reason}<br /></> : "Active"}{cost.recorded_by && <>Recorded by {cost.recorded_by}</>}</td>
              <td>{canManageCosts && !cost.voided_at && <button className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => voidCost(cost)}>Void cost</button>}</td></tr>)}
          </tbody></table></div>}
        {costMeta && costMeta.last_page > 1 && <div className="d-flex align-items-center gap-3"><button className="btn btn-outline-secondary btn-sm" disabled={costMeta.current_page <= 1 || busy} onClick={() => setCostPage((page) => page - 1)}>Previous costs</button><span>Page {costMeta.current_page} of {costMeta.last_page}</span><button className="btn btn-outline-secondary btn-sm" disabled={costMeta.current_page >= costMeta.last_page || busy} onClick={() => setCostPage((page) => page + 1)}>Next costs</button></div>}
      </section>}
    </>}
  </section>;
}
