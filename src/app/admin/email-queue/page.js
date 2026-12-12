"use client";

import { useEffect, useState } from "react";
import useEventSession from "@/services/use-event-session";
import { getApiError } from "@/services/auth";
import { getEmailQueue, runEmailQueueNow, retryQueuedEmail } from "@/services/email-queue";

export default function EmailQueuePage() {
  const { user } = useEventSession();
  const superAdmin = Boolean(user?.roles?.includes("super-admin"));
  const [organizationId, setOrganizationId] = useState("");
  const [organizations, setOrganizations] = useState([]);
  const [queue, setQueue] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadQueue() {
    setLoading(true);
    setError("");
    try {
      const result = await getEmailQueue(organizationId);
      setQueue(result.data);
      setOrganizations(result.organizations || []);
      if (!superAdmin && organizationId === "" && result.organizations?.length) {
        setOrganizationId(result.organizations[0].id);
      }
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    loadQueue();
  }, [user, organizationId]);

  async function runNow() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await runEmailQueueNow(superAdmin ? organizationId : organizationId);
      setNotice(`${result.queued_count} email queue item(s) queued for processing.`);
      await loadQueue();
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setSaving(false);
    }
  }

  async function retry(id) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await retryQueuedEmail(id);
      setNotice("Email queued for retry.");
      await loadQueue();
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setSaving(false);
    }
  }

  const pendingCount = queue.filter((item) => item.status === "pending").length;
  const sentCount = queue.filter((item) => item.status === "sent").length;
  const failedCount = queue.filter((item) => item.status === "failed").length;

  return (
    <div>
      <div className="super-admin-page-heading">
        <div>
          <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Email queue</p>
          <h1>Email queue</h1>
          <p>Monitor signup and system emails. Process pending jobs or retry failed deliveries.</p>
        </div>
        <button className="btn btn-primary" type="button" disabled={saving} onClick={runNow}>
          {saving ? "Processing..." : "Run queue now"}
        </button>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      {superAdmin && organizations.length > 0 && (
        <label className="form-label">Company
          <select className="form-select mb-3" value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
            <option value="">All companies</option>
            {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
          </select>
        </label>
      )}
      <div className="row g-3 mb-4">
        <div className="col-md-4"><article className="account-panel d-block"><small>Pending</small><h2>{pendingCount}</h2></article></div>
        <div className="col-md-4"><article className="account-panel d-block"><small>Sent</small><h2>{sentCount}</h2></article></div>
        <div className="col-md-4"><article className="account-panel d-block"><small>Failed</small><h2>{failedCount}</h2></article></div>
      </div>
      <section className="account-panel d-block">
        <h2>Delivery log</h2>
        {loading ? <p>Loading email queue...</p> : queue.length === 0 ? <p>No signup or system emails queued yet.</p> : (
          <div className="d-grid gap-3">
            {queue.map((item) => (
              <article className="account-panel d-block" key={item.id}>
                <div className="d-flex justify-content-between gap-2">
                  <strong>{item.subject}</strong>
                  <span className={`role-tag ${item.status === "failed" ? "status-cancelled" : item.status === "sent" ? "status-published" : ""}`}>{item.status}</span>
                </div>
                <p className="mb-1">{item.recipient_name ? `${item.recipient_name} — ` : ""}{item.recipient_email}</p>
                <small>{item.organization?.name || "Platform"} · Queued {new Date(item.queued_at).toLocaleString()} · Attempt {item.attempts}</small>
                {item.sent_at && <p className="small mt-2 mb-0">Sent {new Date(item.sent_at).toLocaleString()}</p>}
                {item.error && <pre className="alert alert-danger mt-2 mb-0" style={{ whiteSpace: "pre-wrap" }}>{item.error}</pre>}
                {item.status === "failed" && <button className="btn btn-sm btn-outline-primary mt-2" disabled={saving} onClick={() => retry(item.id)}>Retry</button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
