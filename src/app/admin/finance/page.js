"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import EventDashboardShell from "@/components/EventDashboardShell";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import { eventPath, getAllRecords, recordInvoiceTransaction } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { api } from "@/services/api";
import CorporateBillDetails from "@/components/CorporateBillDetails";
import BookingFinance from "@/components/BookingFinance";
import AppIcon from "@/components/AppIcon";
import { formatMinorMoney as money } from "@/services/money";

export default function FinancePage() {
  const scope = useAdminEventScope(true);
  return <FinanceWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function FinanceWorkspace({ scope }) {
  const [invoices, setInvoices] = useState([]);
  const [bills, setBills] = useState([]);
  const [groupId, setGroupId] = useState("");
  const [invoiceIds, setInvoiceIds] = useState([]);
  const [billConfirmed, setBillConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [financeTab, setFinanceTab] = useState("registration");
  const [form, setForm] = useState({ method: "bank_transfer", reference: "", notes: "", confirmed: false });
  const formHeading = useRef(null);
  const canView = Boolean(scope.teamId && scope.eventId && scope.can("payments.view"));
  useEffect(() => {
    if (selected) formHeading.current?.focus();
  }, [selected]);
  useEffect(() => {
    if (!scope.eventId || !canView) return;
    let active = true;
    Promise.all([getAllRecords(`${eventPath(scope.teamId, scope.eventId)}/invoices`), getAllRecords(`${eventPath(scope.teamId, scope.eventId)}/corporate-invoices`)])
      .then(([records, companyBills]) => { if (active) { setInvoices(records); setBills(companyBills); setLoadFailed(false); setError(""); } })
      .catch((failure) => { if (active) { setLoadFailed(true); setError(getApiError(failure)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canView, revision]);
  function open(invoice, kind, corporate = false) {
    setSelected({ invoice, kind, corporate });
    setForm({ method: "bank_transfer", reference: "", notes: "", confirmed: false });
    setError(""); setNotice("");
  }
  async function submit(event) {
    event.preventDefault();
    if (!window.confirm(`Record this verified ${selected.kind} for ${money(selected.invoice.total_minor, selected.invoice.currency)}? This updates the invoice and entry pass.`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      if (selected.corporate) {
        await api.post(`${eventPath(scope.teamId, scope.eventId)}/corporate-invoices/${selected.invoice.id}/${selected.kind}`, {
          ...form, amount_minor: selected.invoice.total_minor, currency: selected.invoice.currency,
        });
      } else await recordInvoiceTransaction(scope.teamId, scope.eventId, selected.invoice, selected.kind, form);
      setSelected(null);
      setLoading(true);
      setRevision((value) => value + 1);
      setNotice(selected.kind === "payment" ? "Payment recorded. Affected invoices are paid and passes are issued where eligible; existing pass revocations remain in force." : "Full refund recorded. All affected entry passes have been revoked.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  async function createCompanyBill(event) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      await api.post(`${eventPath(scope.teamId, scope.eventId)}/corporate-invoices`, { group_id: groupId, invoice_ids: invoiceIds, confirmed: billConfirmed });
      setInvoiceIds([]); setBillConfirmed(false); setLoading(true); setRevision((value) => value + 1);
      setNotice("Company bill created. Linked invoices cannot be paid separately. No payment was recorded.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  const eligible = invoices.filter((invoice) => invoice.corporate_group && !invoice.corporate_bill && invoice.status === "open" && invoice.total_minor > 0);
  const groups = [...new Map(eligible.map((invoice) => [invoice.corporate_group.id, invoice.corporate_group])).values()];
  const companySelection = eligible.filter((invoice) => invoice.corporate_group.id === groupId);
  const totals = invoices.reduce((result, invoice) => {
    result[invoice.currency] ??= { paid: 0, open: 0, refunded: 0 };
    if (invoice.status in result[invoice.currency]) result[invoice.currency][invoice.status] += invoice.total_minor;
    return result;
  }, {});
  const focusId = !showAll && scope.requestedScope?.teamId === scope.teamId && scope.requestedScope?.eventId === scope.eventId
    ? scope.requestedScope.invoiceId : null;
  const focusedInvoice = focusId ? invoices.find((invoice) => invoice.id === focusId) : null;
  const focusedBill = focusedInvoice?.corporate_bill ? bills.find((bill) => bill.id === focusedInvoice.corporate_bill.id) : null;
  const visibleInvoices = invoices.filter((invoice) => focusId ? invoice.id === focusId : !status || invoice.status === status);
  return <EventDashboardShell superAdmin disabled={saving} preserveSearch footerText="Payment details are restricted to authorized event team members."><div className="super-admin-layout"><AdminWorkspaceSidebar section="finance" disabled={saving} />
    <section className="super-admin-main event-management-workspace">
      <div className="finance-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> FINANCE</p><h1>Payments & invoices</h1>
        <p>Verify external payments, refunds and event booking invoices.</p></div>
        {scope.teamId && scope.eventId && scope.can("registrations.view") && scope.can("conferences.view") && <Link className="btn btn-outline-secondary" aria-disabled={saving || Boolean(selected)} onClick={(event) => { if (saving || selected) event.preventDefault(); }} href={`/admin/registrations?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Back to registrations</Link>}
      </div>
      <AdminEventScope scope={scope} disabled={saving || Boolean(selected)} />
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {scope.teamId && !scope.loading && !scope.can("payments.view") && <div className="alert alert-warning" role="alert">You need View payments permission for this team.</div>}
      {canView && (loading ? <p role="status">Loading invoices...</p> : loadFailed ? <button className="btn btn-outline-secondary" onClick={() => { setError(""); setLoading(true); setRevision((value) => value + 1); }}>Retry invoices</button> : <>
      <div className="finance-summary-grid" aria-label="Finance summary">
        {Object.entries(totals).map(([currency, total]) => (
          <article key={currency}><small>{currency} outstanding</small><strong>{money(total.open, currency)}</strong><p>Paid {money(total.paid, currency)} · Refunded {money(total.refunded, currency)}</p></article>
        ))}
        {Object.keys(totals).length === 0 && <article><small>Total outstanding</small><strong>—</strong><p>No invoices have been issued</p></article>}
      </div>
      <nav className="finance-tabs" aria-label="Finance sections">
        <button type="button" className={financeTab === "registration" ? "active" : ""} onClick={() => setFinanceTab("registration")}><AppIcon name="user-doctor" /><span><strong>Attendee invoices</strong><small>Registration payments</small></span></button>
        <button type="button" className={financeTab === "company" ? "active" : ""} onClick={() => setFinanceTab("company")}><AppIcon name="building" /><span><strong>Company bills</strong><small>Group invoice billing</small></span></button>
        <button type="button" className={financeTab === "bookings" ? "active" : ""} onClick={() => setFinanceTab("bookings")}><AppIcon name="calendar-check" /><span><strong>Booking finance</strong><small>Sponsor, stalls and costs</small></span></button>
      </nav>
      {focusId && <div className="account-panel d-block mb-4">
        <h2>Selected registration invoice</h2>
        {focusedInvoice ? <p className="mb-2">{focusedInvoice.invoice_number} &middot; {focusedInvoice.attendee?.name} &middot; {money(focusedInvoice.total_minor, focusedInvoice.currency)} &middot; {focusedInvoice.status}</p> : <p role="alert">The requested invoice is unavailable for this event. No other invoice has been selected.</p>}
        <button className="btn btn-sm btn-outline-secondary" disabled={saving || Boolean(selected)} onClick={() => setShowAll(true)}>Show all invoices</button>
        {focusedInvoice?.corporate_bill && <div className="mt-3"><p>This invoice is managed through company bill {focusedInvoice.corporate_bill.invoice_number}. Do not collect it separately.</p>
          {focusedBill ? <><CorporateBillDetails bill={focusedBill} />
            {focusedBill.status === "open" && scope.can("payments.manage") && <button className="btn btn-primary" disabled={saving || Boolean(selected)} onClick={() => open(focusedBill, "payment", true)}>Verify full company payment</button>}
          </> : <p role="alert">The linked company bill is unavailable. Contact the finance team before taking action.</p>}
        </div>}
      </div>}
      <details className="account-panel d-block mb-4"><summary><strong>Registration finance summary</strong></summary>
        {Object.entries(totals).map(([currency, total]) => <p key={currency}><strong>{currency}</strong>: Paid {money(total.paid, currency)} / Outstanding {money(total.open, currency)} / Refunded {money(total.refunded, currency)}</p>)}
        {!invoices.length && !loading && <p>No invoices yet. Approval of a registration creates its invoice.</p>}
        <p className="text-secondary mb-0">Paid is the current retained invoice value; refunded is separate. Free approvals create paid zero-value invoices without a money transaction.</p>
      </details>
      <section className="account-panel d-block mb-4 event-payment-history">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
          <div><span className="eyebrow">USER-WISE PAYMENT HISTORY</span><h2 className="mt-2">Event payment records</h2></div>
          <span className="small text-secondary">{invoices.reduce((total, invoice) => total + (invoice.transactions?.length || 0), 0)} transactions</span>
        </div>
        {!invoices.some((invoice) => invoice.transactions?.length) ? <p className="mb-0">No verified payments or refunds have been recorded for this event yet. Free invoices may be settled without a money transaction.</p> : <div className="table-responsive"><table className="table align-middle mb-0">
          <thead><tr><th>User</th><th>Invoice</th><th>Type</th><th>Amount</th><th>Method / reference</th><th>Recorded</th></tr></thead>
          <tbody>{visibleInvoices.flatMap((invoice) => (invoice.transactions || []).map((transaction) => <tr key={transaction.id}>
            <td><strong>{invoice.attendee?.name}</strong><br /><span className="small text-secondary">{invoice.attendee?.registration_number || invoice.attendee?.email}</span></td>
            <td>{invoice.invoice_number}</td><td className="text-capitalize">{transaction.kind}</td>
            <td>{money(transaction.amount_minor, transaction.currency)}</td><td>{transaction.method.replaceAll("_", " ")}<br /><span className="small">{transaction.reference}</span></td>
            <td>{new Date(transaction.recorded_at).toLocaleString()}</td>
          </tr>))}</tbody>
        </table></div>}
      </section>
      {financeTab === "company" && <details className="account-panel d-block mb-4" open><summary><strong>Company billing</strong></summary>
      {scope.can("payments.manage") && !loading && <form className="account-panel d-block mb-4" onSubmit={createCompanyBill}>
        <h2>Create company bill</h2>
        <p>Select approved, unpaid corporate delegates. This links existing invoices, not a second charge. Later approvals can be included in another bill. One currency per bill; no partial payments or refunds.</p>
        <fieldset disabled={saving || Boolean(selected)}><legend className="visually-hidden">Company invoice selection</legend>
          <label className="d-block mb-3">Company group<select className="form-select" required value={groupId} onChange={(event) => { setGroupId(event.target.value); setInvoiceIds([]); setBillConfirmed(false); }}>
            <option value="">Select a company with unbilled invoices</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select></label>
          {companySelection.map((invoice) => <label className="d-flex gap-2 mb-2" key={invoice.id}><input type="checkbox" checked={invoiceIds.includes(invoice.id)} onChange={(event) => { setInvoiceIds(event.target.checked ? [...invoiceIds, invoice.id] : invoiceIds.filter((id) => id !== invoice.id)); setBillConfirmed(false); }} />
            {invoice.attendee?.name} / {invoice.invoice_number} / {money(invoice.total_minor, invoice.currency)}
          </label>)}
          <label className="d-flex gap-2 my-3"><input type="checkbox" required checked={billConfirmed} onChange={(event) => setBillConfirmed(event.target.checked)} />I confirm that this company is being billed for the selected delegates. Their invoices will be managed only through this bill.</label>
          <button className="btn btn-primary" disabled={!invoiceIds.length || !billConfirmed}>Create consolidated company bill</button>
        </fieldset>
      </form>}
      <section className="mb-4"><h2>Company bills</h2><p>Company totals are a subset of the registration finance summary above, not additional revenue. Full refunds require every linked delegate to remain before entry and certificate issuance.</p>
        {bills.map((bill) => <article className="account-panel d-block mb-3" key={bill.id}><CorporateBillDetails bill={bill} />
          {bill.status === "open" && scope.can("payments.manage") && <button className="btn btn-primary" disabled={saving || Boolean(selected)} onClick={() => open(bill, "payment", true)}>Verify full company payment</button>}
          {bill.status === "paid" && scope.can("payments.refund") && <button className="btn btn-outline-danger" disabled={saving || Boolean(selected)} onClick={() => open(bill, "refund", true)}>Record full company refund</button>}
        </article>)}
        {!loading && !bills.length && <p>No company bills issued yet.</p>}
      </section>
      </details>}
      {selected && <form className="account-panel d-block mb-4" onSubmit={submit}><h2 ref={formHeading} tabIndex={-1}>{selected.kind === "payment" ? "Verify received payment" : "Record completed refund"}</h2>
        <p>{selected.invoice.invoice_number} - {selected.invoice.attendee?.name || selected.invoice.company_name} - <strong>{money(selected.invoice.total_minor, selected.invoice.currency)}</strong></p>
        <label className="d-block mb-3">Payment method<select className="form-select" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="external_card">Card paid outside this system</option></select></label>
        <label className="d-block mb-3">Receipt / transfer reference<input className="form-control" required maxLength={150} value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} /></label>
        <label className="d-block mb-3">Verification notes / refund reason<textarea className="form-control" required maxLength={2000} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={form.confirmed} onChange={(event) => setForm({ ...form, confirmed: event.target.checked })} />I have independently verified that this full payment / refund has been completed.</label>
        <button className="btn btn-primary me-2" disabled={saving}>Record {selected.kind}</button><button className="btn btn-outline-secondary" type="button" disabled={saving} onClick={() => setSelected(null)}>Cancel</button>
      </form>}
      {financeTab === "registration" && <>
      {!focusId && <label className="d-block mb-3">Invoice status<select className="form-select" disabled={saving || Boolean(selected)} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All invoices</option>{["open", "paid", "refunded", "void"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
      {!focusId && !visibleInvoices.length && <p>No invoices match this status.</p>}
      {visibleInvoices.length > 0 && <div className="table-responsive"><table className="table"><thead><tr><th>Invoice / attendee</th><th>Amount</th><th>Status</th><th>Transaction history</th><th>Actions</th></tr></thead><tbody>
        {visibleInvoices.map((invoice) => <tr key={invoice.id}>
          <td>{invoice.invoice_number}<br /><strong>{invoice.attendee?.name}</strong><br />{invoice.attendee?.email}{invoice.corporate_bill && <p className="small">Company bill: {invoice.corporate_bill.invoice_number}. Do not collect separately.</p>}</td>
          <td>{money(invoice.total_minor, invoice.currency)}</td><td>{invoice.status}</td>
          <td>{invoice.transactions?.map((transaction) => <p key={transaction.id} className="mb-1">{transaction.kind}: {money(transaction.amount_minor, transaction.currency)}<br />{transaction.method} / {transaction.reference}<br /><small>{new Date(transaction.recorded_at).toLocaleString()}</small></p>)}</td>
          <td>{!invoice.corporate_bill && invoice.total_minor > 0 && invoice.status === "open" && scope.can("payments.manage") && <button className="btn btn-sm btn-primary" disabled={saving || Boolean(selected)} onClick={() => open(invoice, "payment")}>Verify payment</button>}
            {!invoice.corporate_bill && invoice.total_minor > 0 && invoice.status === "paid" && scope.can("payments.refund") && <button className="btn btn-sm btn-outline-danger" disabled={saving || Boolean(selected)} onClick={() => open(invoice, "refund")}>Record refund</button>}
          </td>
        </tr>)}
      </tbody></table></div>}
      </>}
      {financeTab === "bookings" && <section className="account-panel d-block mt-4"><BookingFinance key={eventPath(scope.teamId, scope.eventId)} base={eventPath(scope.teamId, scope.eventId)} canManage={scope.can("payments.manage")} canRefund={scope.can("payments.refund")} canManageCosts={scope.can("booking-costs.manage")} /></section>}
      </>)}
    </section></div></EventDashboardShell>;
}
