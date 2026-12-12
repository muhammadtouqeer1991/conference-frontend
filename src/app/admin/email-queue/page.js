"use client";

import { useEffect, useState } from "react";
import useEventSession from "@/services/use-event-session";
import { getApiError } from "@/services/auth";
import { getEmailQueue, getEmailRecipients, queueEmail, retryQueuedEmail } from "@/services/email-queue";

export default function EmailQueuePage() {
  const { user } = useEventSession();
  const superAdmin = Boolean(user?.roles?.includes("super-admin"));
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [recipients, setRecipients] = useState([]);
  const [queue, setQueue] = useState([]);
  const [form, setForm] = useState({ recipient_user_id: "", recipient_name: "", recipient_email: "", subject: "", body: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([getEmailQueue(organizationId), getEmailRecipients(organizationId)])
      .then(([queueResult, recipientResult]) => {
        if (!active) return;
        setQueue(queueResult.data);
        setRecipients(recipientResult.data);
        setOrganizations(recipientResult.organizations || []);
        if (!organizationId && recipientResult.organizations?.length) {
          setOrganizationId(superAdmin ? "" : recipientResult.organizations[0].id);
        }
      })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, organizationId, superAdmin]);

  async function send(event) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      await queueEmail({
        organization_id: organizationId || null,
        ...form,
        recipient_user_id: form.recipient_user_id || null,
      });
      setNotice("Email queued successfully.");
      setForm({ recipient_user_id: "", recipient_name: "", recipient_email: "", subject: "", body: "" });
      setQueue((await getEmailQueue(organizationId)).data);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }

  async function retry(id) {
    setSaving(true); setError(""); setNotice("");
    try {
      await retryQueuedEmail(id);
      setNotice("Email queued for retry.");
      setQueue((await getEmailQueue(organizationId)).data);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }

  function chooseRecipient(id) {
    const recipient = recipients.find((item) => item.id === id);
    setForm((current) => ({
      ...current,
      recipient_user_id: id,
      recipient_name: recipient?.name || "",
      recipient_email: recipient?.email || "",
    }));
  }

  return (
      <div>
        <div className="super-admin-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Email queue</p><h1>Email queue</h1><p>Send a manual email and track pending, sent and failed delivery attempts.</p></div></div>
        {error && <div className="alert alert-danger">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}
        {organizations.length > 0 && <label className="form-label">Company<select className="form-select mb-3" value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>{superAdmin && <option value="">All companies</option>}{organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label>}
        <div className="row g-4">
          <div className="col-lg-5"><form className="account-panel d-block" onSubmit={send}><h2>Send an email</h2><fieldset disabled={saving}>
            {recipients.length > 0 && <label className="form-label d-block mb-3">Registered user<select className="form-select mt-1" value={form.recipient_user_id} onChange={(event) => chooseRecipient(event.target.value)}><option value="">Enter email manually</option>{recipients.map((recipient) => <option key={recipient.id} value={recipient.id}>{recipient.name} — {recipient.email}</option>)}</select></label>}
            <label className="form-label d-block mb-3">Recipient name<input className="form-control mt-1" maxLength={150} value={form.recipient_name} onChange={(event) => setForm({ ...form, recipient_name: event.target.value })} /></label>
            <label className="form-label d-block mb-3">Recipient email<input className="form-control mt-1" type="email" required maxLength={254} value={form.recipient_email} onChange={(event) => setForm({ ...form, recipient_email: event.target.value })} /></label>
            <label className="form-label d-block mb-3">Subject<input className="form-control mt-1" required minLength={3} maxLength={200} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label>
            <label className="form-label d-block mb-3">Message<textarea className="form-control mt-1" required minLength={3} maxLength={10000} rows={8} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></label>
            <button className="btn btn-primary">{saving ? "Queueing..." : "Queue email"}</button>
          </fieldset></form></div>
          <div className="col-lg-7"><section className="account-panel d-block"><h2>Delivery queue</h2>{loading ? <p>Loading email queue...</p> : queue.length === 0 ? <p>No emails queued yet.</p> : <div className="d-grid gap-3">{queue.map((item) => <article className="account-panel d-block" key={item.id}><div className="d-flex justify-content-between gap-2"><strong>{item.subject}</strong><span className={`role-tag ${item.status === "failed" ? "status-cancelled" : item.status === "sent" ? "status-published" : ""}`}>{item.status}</span></div><p className="mb-1">{item.recipient_name ? `${item.recipient_name} — ` : ""}{item.recipient_email}</p><small>{item.organization?.name || "Platform"} · {new Date(item.queued_at).toLocaleString()} · Attempt {item.attempts}</small>{item.error && <p className="alert alert-danger mt-2 mb-0">{item.error}</p>}{item.status === "failed" && <button className="btn btn-sm btn-outline-primary mt-2" disabled={saving} onClick={() => retry(item.id)}>Retry</button>}</article>)}</div>}</section></div>
        </div>
      </div>
  );
}
