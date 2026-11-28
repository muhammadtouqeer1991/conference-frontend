"use client";

import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { getApiError } from "@/services/auth";
import { getEventBroadcasts, sendEventBroadcast } from "@/services/communications";

const initialForm = {
  title: "",
  message: "",
  audience: "attendees",
  priority: "normal",
  action_url: "",
  confirmed: false,
  emergency_confirmed: false,
};

export default function CommunicationsPage() {
  const scope = useAdminEventScope(true);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const canSend = Boolean(scope.teamId && scope.eventId && scope.can("communications.manage"));
  const requestKey = `${scope.teamId}:${scope.eventId}:${attempt}`;
  const loading = canSend && loadedKey !== requestKey && !error;

  useEffect(() => {
    if (!canSend) return;
    let active = true;
    getEventBroadcasts(scope.teamId, scope.eventId)
      .then((records) => {
        if (active) { setHistory(records); setLoadedKey(requestKey); setError(""); }
      })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canSend, requestKey]);

  async function send(event) {
    event.preventDefault();
    if (!canSend || !form.confirmed) return;
    const emergency = form.priority === "emergency";
    if (emergency && (!form.emergency_confirmed || !window.confirm("Send this emergency broadcast now? It will create an in-app alert for every matching recipient."))) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const record = await sendEventBroadcast(scope.teamId, scope.eventId, {
        ...form,
        action_url: form.action_url.trim() || null,
      });
      setHistory((items) => [record, ...items]);
      setForm(initialForm);
      setNotice(`Broadcast saved and delivered in-app to ${record.recipient_count} recipient${record.recipient_count === 1 ? "" : "s"}.`);
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="communications-workspace">
      <div className="super-admin-page-heading">
        <div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Communications</p><h1>Event updates & alerts</h1><p>Send targeted in-app announcements and emergency notices. External channels stay disabled until providers are configured.</p></div>
      </div>
      <AdminEventScope scope={scope} disabled={saving} />
      {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Retry</button></div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {!scope.loading && scope.teamId && !scope.can("communications.manage") && <div className="alert alert-warning" role="alert">You need Send event updates permission for this event team.</div>}
      {canSend && <div className="row g-4 align-items-start">
        <div className="col-lg-5">
          <form className="account-panel d-block" onSubmit={send}>
            <h2>New announcement</h2>
            <fieldset disabled={saving}>
              <label className="d-block mb-3">Title<input className="form-control mt-1" required minLength={3} maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
              <label className="d-block mb-3">Message<textarea className="form-control mt-1" rows={6} required minLength={10} maxLength={2000} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></label>
              <label className="d-block mb-3">Audience<select className="form-select mt-1" value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })}><option value="attendees">Approved delegates</option><option value="staff">Active event staff</option><option value="partners">Approved sponsors & exhibitors</option><option value="all">All approved event participants</option></select></label>
              <label className="d-block mb-3">Priority<select className="form-select mt-1" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value, emergency_confirmed: false })}><option value="normal">Normal update</option><option value="emergency">Emergency alert</option></select></label>
              <label className="d-block mb-3">Action link (optional)<input className="form-control mt-1" maxLength={255} placeholder="/my-registrations" value={form.action_url} onChange={(event) => setForm({ ...form, action_url: event.target.value })} /><small className="text-secondary">Use a local app path beginning with /.</small></label>
              <label className="d-flex gap-2 mb-2"><input type="checkbox" required checked={form.confirmed} onChange={(event) => setForm({ ...form, confirmed: event.target.checked })} />I reviewed the title, message and selected audience.</label>
              {form.priority === "emergency" && <label className="d-flex gap-2 mb-3 text-danger"><input type="checkbox" required checked={form.emergency_confirmed} onChange={(event) => setForm({ ...form, emergency_confirmed: event.target.checked })} />I confirm this message is urgent and should be sent immediately.</label>}
              <button className="btn btn-primary" disabled={!form.confirmed || (form.priority === "emergency" && !form.emergency_confirmed)}>{saving ? "Sending..." : form.priority === "emergency" ? "Send emergency alert" : "Send update"}</button>
            </fieldset>
            <p className="small mt-3 mb-0">Channel: in-app notifications. Email, SMS and WhatsApp providers are not configured, so this action does not claim external delivery.</p>
          </form>
        </div>
        <div className="col-lg-7">
          <section className="account-panel d-block">
            <h2>Delivery history</h2>
            {loading ? <p role="status">Loading broadcast history...</p> : history.length === 0 ? <p>No updates sent for this event yet.</p> : <div className="d-grid gap-3">{history.map((record) => <article className="communication-history-item" key={record.id}>
              <div className="d-flex flex-wrap justify-content-between gap-2"><span className={`role-tag ${record.priority === "emergency" ? "status-cancelled" : ""}`}>{record.priority}</span><small>{new Date(record.sent_at).toLocaleString()}</small></div>
              <h3>{record.title}</h3><p>{record.message}</p><small>{record.recipient_count} recipient{record.recipient_count === 1 ? "" : "s"} · In-app delivered · {record.sender}</small>
            </article>)}</div>}
          </section>
        </div>
      </div>}
    </section>
  );
}
