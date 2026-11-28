"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";

const emptyForm = { name: "", description: "", is_active: true };

export default function TracksPage() {
  const scope = useAdminEventScope();
  return <TrackWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function TrackWorkspace({ scope }) {
  const [tracks, setTracks] = useState([]);
  const [trackId, setTrackId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [kind, setKind] = useState("track");
  const [editingId, setEditingId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = scope.can("conferences.manage");
  const path = scope.eventId ? `${eventPath(scope.teamId, scope.eventId)}/tracks` : "";
  useEffect(() => {
    if (!path || !canManage) return;
    let active = true;
    api.get(path).then(({ data }) => { if (active) { setTracks(data.data); setTrackId(data.data[0]?.id || ""); setLoaded(true); } })
      .catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(true); } });
    return () => { active = false; };
  }, [path, canManage]);
  async function save(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const base = kind === "topic" ? `${path}/${encodeURIComponent(trackId)}/topics` : path;
      const details = { ...form, name: form.name.trim(), description: form.description.trim() || null };
      const response = editingId ? await api.put(`${base}/${encodeURIComponent(editingId)}`, details) : await api.post(base, details);
      const result = await api.get(path);
      setTracks(result.data.data);
      if (kind === "track") setTrackId(response.data.data.id);
      setForm(emptyForm); setEditingId("");
      setNotice(`${kind === "track" ? "Track" : "Topic"} saved. Inactive items stay on existing sessions but cannot be assigned to new sessions.`);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  function edit(record, recordKind, parentId) {
    setKind(recordKind); setEditingId(record.id); setForm({ name: record.name, description: record.description || "", is_active: record.is_active });
    if (parentId) setTrackId(parentId);
    setError(""); setNotice("");
  }
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={`/admin/program?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Event schedule</Link></header><section className="workspace-content container">
    <h1>Tracks & topics</h1><p className="text-secondary">Organize medical sessions into a field (track) and a subject (topic). For example: Cardiology → Heart failure. Each topic belongs to one track in this event. Classification does not grant account roles, change entry access, or award credits.</p>
    <AdminEventScope scope={scope} disabled={saving} />
    {error && <div role="alert" className="alert alert-danger">{error}</div>}{notice && <div role="status" className="alert alert-success">{notice}</div>}
    {scope.teamId && !scope.loading && !canManage && <p role="alert">You need Manage conferences permission for this team.</p>}
    {scope.eventId && canManage && <div className="row g-4"><div className="col-lg-5"><form className="account-panel d-block" onSubmit={save}>
      <h2>{editingId ? "Edit" : "Add"} {kind}</h2><fieldset disabled={saving || !loaded}><legend className="visually-hidden">Track or topic details</legend>
        <label className="d-block mb-3">Add a<select className="form-select mt-2" value={kind} disabled={Boolean(editingId)} onChange={(event) => { setKind(event.target.value); setForm(emptyForm); }}><option value="track">Track — medical field</option><option value="topic">Topic — subject within a track</option></select></label>
        {kind === "topic" && <label className="d-block mb-3">Parent track<select className="form-select mt-2" required value={trackId} disabled={Boolean(editingId)} onChange={(event) => setTrackId(event.target.value)}><option value="">Create a track first</option>{tracks.map((track) => <option key={track.id} value={track.id}>{track.name}{!track.is_active ? " (Inactive)" : ""}</option>)}</select></label>}
        <label className="d-block mb-3">Name<input className="form-control mt-2" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label className="d-block mb-3">Description (optional)<textarea className="form-control mt-2" maxLength={2000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />Active for new session assignments</label>
        <button className="btn btn-primary" disabled={kind === "topic" && !trackId}>Save {kind}</button>{editingId && <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setEditingId(""); setForm(emptyForm); }}>Cancel edit</button>}
      </fieldset>
    </form></div><div className="col-lg-7"><h2>Event classification</h2>{!loaded ? <p role="status">Loading tracks and topics...</p> : !tracks.length ? <p>No tracks yet. Add a medical field, then its topics.</p> : tracks.map((track) => <section className="account-panel d-block mb-3" key={track.id}><div className="d-flex justify-content-between gap-2"><h3>{track.name}</h3><button className="btn btn-outline-secondary btn-sm" disabled={saving} onClick={() => edit(track, "track")}>Edit track {track.name}</button></div><p>{track.is_active ? "Active" : "Inactive — existing sessions preserved"}{track.description ? ` / ${track.description}` : ""}</p>
      {!track.topics.length ? <p>No topics in this track.</p> : <ul>{track.topics.map((topic) => <li className="mb-2" key={topic.id}>{topic.name} / {topic.is_active ? "Active" : "Inactive"} {topic.description && <span> / {topic.description}</span>}<button className="btn btn-link btn-sm" disabled={saving} onClick={() => edit(topic, "topic", track.id)}>Edit topic {topic.name}</button></li>)}</ul>}
      <button className="btn btn-outline-primary btn-sm" disabled={saving} onClick={() => { setKind("topic"); setTrackId(track.id); setEditingId(""); setForm(emptyForm); }}>Add topic to {track.name}</button>
    </section>)}</div></div>}
  </section></main>;
}
