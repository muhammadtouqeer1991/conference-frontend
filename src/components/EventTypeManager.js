"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

function EventTypeEditor({ type, saving, onSave }) {
  const [name, setName] = useState(type.name);
  const [active, setActive] = useState(type.active);
  return <form className="admin-event-type-row" onSubmit={(event) => { event.preventDefault(); onSave(type.slug, { name, active }); }}>
    <label>Event type name<input className="form-control mt-2" required maxLength={100} value={name} disabled={saving} onChange={(event) => setName(event.target.value)} /></label>
    <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={active} disabled={saving} onChange={(event) => setActive(event.target.checked)} />Available to clients</label>
    <button className="btn btn-outline-secondary" disabled={saving || (name === type.name && active === type.active)}>Save type</button>
  </form>;
}

export default function EventTypeManager() {
  const [types, setTypes] = useState([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api.get("/admin/event-types").then(({ data }) => {
      if (active) { setTypes(data.data); setError(""); }
    }).catch((failure) => {
      if (active) setError(getApiError(failure));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  async function save(slug, attributes) {
    setSaving(true); setError(""); setSuccess("");
    try {
      const { data } = slug ? await api.patch(`/admin/event-types/${encodeURIComponent(slug)}`, attributes) : await api.post("/admin/event-types", attributes);
      setTypes((current) => (slug ? current.map((type) => type.slug === slug ? data.data : type) : [...current, data.data]).sort((a, b) => a.name.localeCompare(b.name)));
      if (!slug) setName("");
      setSuccess(slug ? "Event type updated." : "Event type added and available in the client requirement form.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }

  return <section className="account-panel d-block mt-4" aria-labelledby="event-type-management">
    <h2 id="event-type-management">Event types</h2>
    <p className="text-secondary">Add event types for the client form. Turn off availability to stop new selections; existing requirements retain the name submitted by the client.</p>
    {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" disabled={saving} onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Reload types</button></div>}
    {success && <p className="alert alert-success" role="status">{success}</p>}
    {loading ? <p role="status">Loading event types...</p> : <>
      <form className="admin-event-type-add mb-4" onSubmit={(event) => { event.preventDefault(); save(null, { name }); }}>
        <label>New event type<input className="form-control mt-2" required maxLength={100} value={name} disabled={saving} placeholder="e.g. Corporate Retreat" onChange={(event) => setName(event.target.value)} /></label>
        <button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Add event type"}</button>
      </form>
      {!types.length && !error && <p>No event types yet. Add a type so clients can create requirements.</p>}
      {types.map((type) => <EventTypeEditor key={`${type.slug}-${type.name}-${type.active}`} type={type} saving={saving} onSave={save} />)}
    </>}
  </section>;
}
