"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { eventPath } from "@/services/admin-events";

const initialForm = { name: "", location: "", is_active: true };

export default function GatesPage() {
  const scope = useAdminEventScope(true);
  return <GateWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function GateWorkspace({ scope }) {
  const [gates, setGates] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const canManage = scope.can("staff.manage");
  const path = scope.eventId ? `${eventPath(scope.teamId, scope.eventId)}/gates` : "";

  useEffect(() => {
    if (!path || !canManage) return;
    let active = true;
    api.get(path).then(({ data }) => { if (active) { setGates(data.data); setLoaded(true); setError(""); } })
      .catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(false); } });
    return () => { active = false; };
  }, [path, canManage, attempt]);

  async function save(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const details = { ...form, name: form.name.trim(), location: form.location.trim() || null };
      if (editingId) await api.put(`${path}/${encodeURIComponent(editingId)}`, details);
      else await api.post(path, details);
      setEditingId(""); setForm(initialForm); setNotice("Gate saved. Closed gates block new entries and assignments; existing attendance history is kept.");
      setLoaded(false); setAttempt((value) => value + 1);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }

  const scopeQuery = `organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;
  return <section>
    <h1>Manage entry gates</h1><p className="text-secondary">Create named entrances, set their location, and open or close entry. Once gates are configured, scanners and new gate duties must use an open gate. Closing a gate does not erase staff assignments or attendance.</p>
    {scope.teamId && scope.eventId && <div className="d-flex flex-wrap gap-2 mb-3">
      {scope.can("attendance.scan") && <Link className="btn btn-outline-secondary" aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }} href={`/admin/attendance?${scopeQuery}`}>Scan entry pass</Link>}
      {canManage && <Link className="btn btn-outline-secondary" aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }} href={`/admin/staff?${scopeQuery}`}>Assign gate staff</Link>}
    </div>}
    <AdminEventScope scope={scope} disabled={saving} />
    {error && <div className="alert alert-danger" role="alert">{error} <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Retry gates</button></div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
    {scope.teamId && !scope.loading && !canManage && <p role="alert">You need Manage staff permission for this event team.</p>}
    {scope.eventId && canManage && <div className="row g-4"><div className="col-lg-5"><form className="account-panel d-block" onSubmit={save}>
      <h2>{editingId ? "Edit gate" : "Add gate"}</h2><fieldset disabled={saving || !loaded}><legend className="visually-hidden">Gate details</legend>
        <label className="d-block mb-3">Gate name<input className="form-control mt-2" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label className="d-block mb-3">Location / directions (optional)<input className="form-control mt-2" maxLength={200} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />Open for entry</label>
        <button className="btn btn-primary">Save gate</button>{editingId && <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setEditingId(""); setForm(initialForm); }}>Cancel</button>}
      </fieldset>
    </form></div><div className="col-lg-7"><section className="account-panel d-block"><h2>Event gates</h2>{!loaded ? <p role="status">{error ? "Gates could not be loaded." : "Loading gates..."}</p> : !gates.length ? <p>No configured gates yet. Add all entrances before assigning staff or scanning entry.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Name</th><th>Location</th><th>Entry</th><th>Action</th></tr></thead><tbody>{gates.map((gate) => <tr key={gate.id}><td>{gate.name}</td><td>{gate.location || "-"}</td><td>{gate.is_active ? "Open" : "Closed"}</td><td><button type="button" className="btn btn-outline-secondary btn-sm" disabled={saving} onClick={() => { setEditingId(gate.id); setForm({ name: gate.name, location: gate.location || "", is_active: gate.is_active }); setError(""); setNotice(""); }}>Edit</button></td></tr>)}</tbody></table></div>}</section></div></div>}
  </section>;
}
