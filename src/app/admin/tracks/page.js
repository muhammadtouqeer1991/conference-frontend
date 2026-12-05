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
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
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
  const programHref = `/admin/program?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;
  const activeTracks = tracks.filter((track) => track.is_active).length;
  const activeTopics = tracks.reduce((total, track) => total + track.topics.filter((topic) => topic.is_active).length, 0);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleTracks = tracks.filter((track) => {
    if (activeOnly && !track.is_active) return false;
    if (!normalizedSearch) return true;
    return [track.name, track.description, ...track.topics.map((topic) => `${topic.name} ${topic.description || ""}`)]
      .some((value) => String(value || "").toLowerCase().includes(normalizedSearch));
  });
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={programHref}>Event schedule</Link></header><section className="workspace-content container">
    <header className="tracks-page-heading"><div><span className="eyebrow">Scientific classification</span><h1>Tracks & topics</h1><p>Organize sessions into a medical field and its subjects.</p></div><Link className="btn btn-outline-primary" href={programHref}>Assign subjects in schedule</Link></header>
    <AdminEventScope scope={scope} disabled={saving} />
    {error && <div role="alert" className="alert alert-danger">{error}</div>}{notice && <div role="status" className="alert alert-success">{notice}</div>}
    {scope.teamId && !scope.loading && !canManage && <p className="alert alert-danger" role="alert">Manage conferences permission is required for this event team.</p>}
    {scope.eventId && canManage && <>
      {!loaded && <p role="status">Loading track setup...</p>}
      {loaded && <>
        <div className="tracks-summary">
          <article><span>01</span><div><small>Medical tracks</small><strong>{tracks.length}</strong></div></article>
          <article><span>02</span><div><small>Active tracks</small><strong>{activeTracks}</strong></div></article>
          <article><span>03</span><div><small>Topics</small><strong>{tracks.reduce((total, track) => total + track.topics.length, 0)}</strong></div></article>
          <article><span>04</span><div><small>Active topics</small><strong>{activeTopics}</strong></div></article>
        </div>
        <div className="tracks-workspace">
          <form className="account-panel d-block tracks-create-form" onSubmit={save}>
            <div className="tracks-section-heading"><div><span className="eyebrow">{editingId ? "Edit item" : "Add item"}</span><h2>{editingId ? `Edit ${kind}` : `Create ${kind}`}</h2></div>{editingId && <span className="role-tag">Editing</span>}</div>
            <fieldset disabled={saving}><legend className="visually-hidden">Track or topic details</legend>
              {kind === "topic" && <label className="d-block mb-3">Parent track<select className="form-select mt-2" required value={trackId} disabled={Boolean(editingId)} onChange={(event) => setTrackId(event.target.value)}><option value="">Choose a track</option>{tracks.map((track) => <option key={track.id} value={track.id}>{track.name}{!track.is_active ? " — inactive" : ""}</option>)}</select></label>}
              <label className="d-block mb-3">{kind === "track" ? "Track name" : "Topic name"}<input className="form-control mt-2" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={kind === "track" ? "Example: Cardiology" : "Example: Heart failure"} /></label>
              <label className="d-block mb-3">Description (optional)<textarea className="form-control mt-2" maxLength={2000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Short guidance for program planners" /></label>
              <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} /><span>Available for new session assignments</span></label>
              <div className="d-flex flex-wrap gap-2"><button className="btn btn-primary" disabled={kind === "topic" && !trackId}>{editingId ? "Save changes" : `Create ${kind}`}</button>{editingId && <button type="button" className="btn btn-outline-secondary" onClick={() => { setEditingId(""); setKind("track"); setForm(emptyForm); }}>Cancel</button>}</div>
            </fieldset>
          </form>
          <section className="tracks-list-panel">
            <div className="tracks-section-heading"><div><span className="eyebrow">Event structure</span><h2>Track library</h2></div><span className="role-tag">{visibleTracks.length} shown</span></div>
            <div className="tracks-filter-bar"><label>Search<input className="form-control mt-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Track or topic name" /></label><label className="d-flex align-items-center gap-2"><input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} />Active tracks only</label></div>
            {!tracks.length ? <div className="account-panel d-block tracks-empty"><div className="setup-resource-icon">01</div><h3>Create your first track</h3><p>Start with a broad medical field, such as Cardiology, Surgery or Pediatrics. Then add specific topics under it.</p></div> : !visibleTracks.length ? <div className="account-panel d-block tracks-empty"><h3>No matching items</h3><p>Clear the search or active-only filter to see the track library.</p></div> : <div className="tracks-list">{visibleTracks.map((track) => <article className="account-panel d-block track-card" key={track.id}>
              <div className="track-card-heading"><div><span className={`role-tag ${track.is_active ? "track-status-active" : "track-status-inactive"}`}>{track.is_active ? "Active track" : "Inactive track"}</span><h3>{track.name}</h3>{track.description && <p>{track.description}</p>}</div><button className="btn btn-outline-secondary btn-sm" disabled={saving} onClick={() => edit(track, "track")}>Edit track</button></div>
              <div className="track-topics"><div className="track-topics-heading"><span>Topics</span><strong>{track.topics.length}</strong></div>{!track.topics.length ? <p className="track-topic-empty">No topics yet. Add the first subject for this field.</p> : track.topics.map((topic) => <div className="track-topic-row" key={topic.id}><div><strong>{topic.name}</strong>{topic.description && <p>{topic.description}</p>}<span className={topic.is_active ? "track-topic-active" : "track-topic-inactive"}>{topic.is_active ? "Active" : "Inactive"}</span></div><button className="btn btn-link btn-sm" disabled={saving} onClick={() => edit(topic, "topic", track.id)}>Edit</button></div>)}
              </div>
              <button className="btn btn-outline-primary btn-sm" disabled={saving} onClick={() => { setKind("topic"); setTrackId(track.id); setEditingId(""); setForm(emptyForm); }}>Add topic</button>
            </article>)}</div>}
          </section>
        </div>
      </>}
    </>}
  </section></main>;
}
