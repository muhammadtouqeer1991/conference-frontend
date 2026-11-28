"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { eventPath, getAllRecords } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { areaPayload, areaTypes } from "@/services/area-access-input";
import { localMealTime, mealTime } from "@/services/catering-input";

const empty = { name: "", area_type: "vip", location: "", starts_at: "", ends_at: "", capacity: "50", is_active: true, category_ids: [], pass_type_ids: [] };

export default function AccessAreasPage() {
  const scope = useAdminEventScope();
  return <AccessAreasWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function AccessAreasWorkspace({ scope }) {
  const [areas, setAreas] = useState([]);
  const [choices, setChoices] = useState({ categories: [], pass_types: [] });
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState("");
  const [details, setDetails] = useState(null);
  const [history, setHistory] = useState(null);
  const [token, setToken] = useState("");
  const [direction, setDirection] = useState("entry");
  const [email, setEmail] = useState("");
  const [override, setOverride] = useState({ registration_number: "", decision: "allow", reason: "" });
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const input = useRef(null);
  const canView = scope.can("areas.view"), canManage = scope.can("areas.manage"), canReport = scope.can("reports.view");
  const base = scope.eventId ? eventPath(scope.teamId, scope.eventId) : "";
  const event = scope.events.find((row) => row.id === scope.eventId);
  const area = areas.find((row) => row.id === selected);
  useEffect(() => {
    if (!base || !canView) return;
    let active = true;
    Promise.all([api.get(`${base}/access-areas`), canManage ? api.get(`${base}/access-areas/choices`) : Promise.resolve(null)])
      .then(([response, options]) => {
        if (!active) return;
        setAreas(response.data.data); setLoaded(true);
        if (options) setChoices(options.data.data);
        setSelected((current) => response.data.data.some((row) => row.id === current) ? current : response.data.data[0]?.id || "");
      }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, canView, canManage, revision]);
  useEffect(() => {
    if (!base || !canView || busy) return;
    const timer = setInterval(() => setRevision((current) => current + 1), 15000);
    return () => clearInterval(timer);
  }, [base, canView, busy]);
  useEffect(() => {
    if (!base || !selected) return;
    let active = true;
    const path = `${base}/access-areas/${encodeURIComponent(selected)}`;
    if (canManage) api.get(`${path}/details`).then((response) => { if (active) setDetails({ selected, revision, data: response.data.data }); })
      .catch((failure) => { if (active) setDetails({ selected, revision, error: getApiError(failure) }); });
    if (canReport) getAllRecords(`${path}/history`).then((rows) => { if (active) setHistory({ selected, revision, rows }); })
      .catch((failure) => { if (active) setHistory({ selected, revision, error: getApiError(failure) }); });
    return () => { active = false; };
  }, [base, selected, canManage, canReport, revision]);
  function edit(row) {
    setEditing(row); setError(""); setNotice("");
    setForm({ name: row.name, area_type: row.area_type, location: row.location, starts_at: localMealTime(row.starts_at),
      ends_at: localMealTime(row.ends_at), capacity: String(row.capacity), is_active: row.is_active,
      category_ids: row.categories.map((item) => item.id), pass_type_ids: row.pass_types.map((item) => item.id) });
  }
  async function save(e) {
    e.preventDefault(); setError(""); setNotice("");
    let payload;
    try { payload = areaPayload(form, event); } catch (failure) { setError(failure.message); return; }
    setBusy(true);
    try {
      if (editing) await api.put(`${base}/access-areas/${encodeURIComponent(editing.id)}`, payload);
      else await api.post(`${base}/access-areas`, payload);
      setEditing(null); setForm(empty); setRevision((current) => current + 1);
      setNotice("Area saved. Matching category OR active pass type permits entry unless an attendee override applies. Gate entry and saved payment clearance remain required.");
    } catch (failure) { setError(getApiError(failure)); } finally { setBusy(false); }
  }
  async function scan(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await api.post(`${base}/access-areas/${encodeURIComponent(selected)}/scan`, { token: token.trim(), direction });
      const snapshot = response.data.data.display_snapshot;
      setNotice(`${direction === "entry" ? "Entry recorded" : "Exit recorded; capacity released"}: ${snapshot.attendee_name} / ${snapshot.registration_number} / ${snapshot.area_name}.`);
      setRevision((current) => current + 1);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setToken(""); setBusy(false); input.current?.focus(); }
  }
  async function assign(assigned, operatorEmail = email) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api.post(`${base}/access-areas/${encodeURIComponent(selected)}/operators`, { email: operatorEmail.trim(), assigned });
      setEmail(""); setNotice(assigned ? "Scanner assigned to this area." : "Scanner assignment removed immediately.");
      setRevision((current) => current + 1);
    } catch (failure) { setError(getApiError(failure)); } finally { setBusy(false); }
  }
  async function saveOverride(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await api.post(`${base}/access-areas/${encodeURIComponent(selected)}/overrides`, { ...override, registration_number: override.registration_number.trim(), reason: override.reason.trim() });
      setOverride({ registration_number: "", decision: "allow", reason: "" });
      setNotice("Override saved for future entry. Existing visits are unchanged; allow never bypasses approval, payment, gate, window or capacity checks.");
      setRevision((current) => current + 1);
    } catch (failure) { setError(getApiError(failure)); } finally { setBusy(false); }
  }
  const currentDetails = details?.selected === selected && details.revision === revision ? details : null;
  const currentHistory = history?.selected === selected && history.revision === revision ? history : null;
  const locked = Boolean(editing?.visits_count);
  const categoryChoices = [...choices.categories, ...(editing?.categories || []).filter((row) => !choices.categories.some((item) => item.id === row.id))];
  const typeChoices = [...choices.pass_types, ...(editing?.pass_types || []).filter((row) => !choices.pass_types.some((item) => item.id === row.id))];
  function toggle(field, id, checked) {
    setForm({ ...form, [field]: checked ? [...form[field], id] : form[field].filter((value) => value !== id) });
  }
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-access-areas">My area entitlements</Link></header><section className="workspace-content container">
    <span className="eyebrow">AREA ACCESS CONTROL</span><h1>Area access & occupancy</h1>
    <p className="text-secondary">Use the existing attendee QR after main gate entry. Category OR active pass-type rules grant access; individual block/allow overrides take precedence. Each entry needs approval, saved payment clearance and capacity. Area visits do not create session attendance, CME credits or gate entries.</p>
    <AdminEventScope scope={scope} disabled={busy} />
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!scope.loading && scope.teamId && !canView && <p role="alert">Ask Super Admin for View areas and the required Manage areas or Scan areas permissions. Gate/catering permissions alone do not grant area access.</p>}
    {base && canView && (!loaded ? !error && <p role="status">Loading access areas...</p> : <>
      <div className="d-flex flex-wrap gap-3 align-items-end mb-4"><label>Access area<select className="form-select mt-1" disabled={busy} value={selected} onChange={(e) => { setSelected(e.target.value); setToken(""); setError(""); setNotice(""); }}>
        {!areas.length && <option value="">No configured or assigned areas</option>}{areas.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label><button className="btn btn-outline-secondary" disabled={busy} onClick={() => { setError(""); setRevision((current) => current + 1); }}>Refresh occupancy</button></div>
      {area && <section className="account-panel d-block mb-4"><h2 className="h4">{area.name}</h2>
        <p>{areaTypes[area.area_type]} / {area.location} / {area.is_active ? "Open status" : "Closed to new entry"}</p>
        <p>{mealTime(area.starts_at, event.timezone)} to {mealTime(area.ends_at, event.timezone)} ({event.timezone})</p>
        <p><strong>Inside now: {area.occupancy} / {area.capacity}</strong> · Recorded entries: {area.visits_count} · Remaining: {Math.max(0, area.capacity - area.occupancy)}</p>
        <p className="small">Occupancy refreshes every 15 seconds. The server enforces the limit atomically on every scan. Exit remains available after closure or entitlement changes.</p>
        <p className="small">Categories: {area.categories.map((row) => row.name).join(", ") || "None"} / Pass types: {area.pass_types.map((row) => `${row.name}${row.is_active ? "" : " (inactive)"}`).join(", ") || "None"}. No matching rule means no access unless individually allowed.</p>
        {canManage && <button className="btn btn-outline-primary" disabled={busy} onClick={() => edit(area)}>Edit area rules</button>}
        {area.can_scan ? <form className="mt-4" onSubmit={scan}><fieldset disabled={busy || scope.loading}><legend className="h5">Scan attendee area entry / exit</legend>
          <label className="d-block mb-3">Scan direction<select className="form-select mt-1" value={direction} onChange={(e) => { setDirection(e.target.value); setToken(""); }}><option value="entry">Entry — admit only after successful scan</option><option value="exit">Exit — release current occupancy</option></select></label>
          <label className="d-block mb-3">Attendee QR token<input ref={input} className="form-control mt-1" required minLength={64} maxLength={64} autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
          <button className="btn btn-primary">Record {direction}</button>
        </fieldset></form> : <p className="mt-3">Scanning requires Scan areas permission and an assignment to this area. Managers/report viewers are not automatically scanners.</p>}
      </section>}
      <div className="row g-4">{canManage && <div className="col-lg-6"><form className="account-panel d-block" onSubmit={save}><h2 className="h4">{editing ? "Edit access area" : "Create access area"}</h2>
        {locked && <p className="alert alert-info">Visits exist: identity/location/window are locked. You may update capacity, open status and future-entry rules. Existing visitors can still exit.</p>}
        <fieldset disabled={busy || locked}><legend className="visually-hidden">Area identity and window</legend>
          <label className="d-block mb-3">Area name<input className="form-control mt-1" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="d-block mb-3">Area type<select className="form-select mt-1" value={form.area_type} onChange={(e) => setForm({ ...form, area_type: e.target.value })}>{Object.entries(areaTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="d-block mb-3">Location<input className="form-control mt-1" required maxLength={200} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
          <label className="d-block mb-3">Entry opens<input className="form-control mt-1" type="datetime-local" step="1" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
          <label className="d-block mb-3">Entry closes<input className="form-control mt-1" type="datetime-local" step="1" required value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
        </fieldset><p className="small">Form times use your browser&apos;s local timezone{event ? `; event timezone is ${event.timezone}` : ""}.</p>
        <fieldset disabled={busy}><legend className="h6">Capacity & future entry rules</legend>
          <label className="d-block mb-3">Maximum inside<input className="form-control mt-1" type="number" min={1} max={1000000} step={1} required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></label>
          <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Open for new entry during the window</label>
          <fieldset className="mb-3"><legend className="h6">Eligible categories (OR)</legend>{categoryChoices.map((row) => <label key={row.id} className="d-flex gap-2 mb-2"><input type="checkbox" checked={form.category_ids.includes(row.id)} onChange={(e) => toggle("category_ids", row.id, e.target.checked)} />{row.name}</label>)}</fieldset>
          <fieldset className="mb-3"><legend className="h6">Eligible active pass types (OR)</legend>{typeChoices.map((row) => <label key={row.id} className="d-flex gap-2 mb-2"><input type="checkbox" checked={form.pass_type_ids.includes(row.id)} onChange={(e) => toggle("pass_type_ids", row.id, e.target.checked)} />{row.name}</label>)}</fieldset>
          <p className="small">Empty rules deny all by default; individual allow overrides can grant specific attendees access. Rules never assign account roles.</p><button className="btn btn-primary">Save area</button>{editing && <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setEditing(null); setForm(empty); }}>Cancel edit</button>}
        </fieldset></form></div>}
        {canManage && area && <div className="col-lg-6"><section className="account-panel d-block"><h2 className="h4">Scanner assignments: {area.name}</h2>
          <p className="small">Assign signed-up team members with View conferences, View areas and Scan areas. Super Admin can scan all areas without assignment. Removing an assignment or permission immediately blocks future scans.</p>
          <form onSubmit={(e) => { e.preventDefault(); assign(true); }}><fieldset disabled={busy}><legend className="visually-hidden">Assign scanner</legend><label className="d-block mb-3">Operator email<input type="email" className="form-control mt-1" required value={email} onChange={(e) => setEmail(e.target.value)} /></label><button className="btn btn-outline-primary">Assign scanner</button></fieldset></form>
          {currentDetails?.error && <p role="alert">{currentDetails.error}</p>}{currentDetails?.data && <ul className="mt-3">{currentDetails.data.operators.map((row) => <li key={row.id}>{row.name} / {row.email} <button className="btn btn-link" disabled={busy} onClick={() => assign(false, row.email)}>Remove assignment</button></li>)}</ul>}
          <h2 className="h4 mt-4">Attendee access override</h2><p className="small">Use the attendee&apos;s registration reference. Block overrides all matching rules; allow overrides category/type only. Reasons are audited: do not enter identity numbers, medical details or other sensitive data.</p>
          <form onSubmit={saveOverride}><fieldset disabled={busy}><legend className="visually-hidden">Attendee override</legend>
            <label className="d-block mb-3">Registration number<input className="form-control mt-1" required maxLength={100} value={override.registration_number} onChange={(e) => setOverride({ ...override, registration_number: e.target.value })} /></label>
            <label className="d-block mb-3">Override decision<select className="form-select mt-1" value={override.decision} onChange={(e) => setOverride({ ...override, decision: e.target.value })}><option value="allow">Allow — category/type exception only</option><option value="block">Block — deny new entry</option><option value="default">Remove override — use area rules</option></select></label>
            <label className="d-block mb-3">Override reason<input className="form-control mt-1" required maxLength={500} value={override.reason} onChange={(e) => setOverride({ ...override, reason: e.target.value })} /></label><button className="btn btn-outline-primary">Save attendee override</button>
          </fieldset></form>{currentDetails?.data && <ul className="mt-3">{currentDetails.data.overrides.map((row) => <li key={row.id}>{row.registration_number}: {row.decision} / {row.reason}</li>)}</ul>}
        </section></div>}
      </div>
      {area && canReport && <section className="account-panel d-block mt-4"><h2 className="h4">Area visit history: {area.name}</h2><p className="small">Re-entry is a new visit, not a new attendee. These visits do not count as session attendance or certificate credits.</p>
        {currentHistory?.error ? <p role="alert">{currentHistory.error}</p> : !currentHistory ? <p role="status">Loading visits...</p> : !currentHistory.rows.length ? <p>No visits recorded.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Attendee / reference</th><th>Entry</th><th>Exit</th></tr></thead><tbody>{currentHistory.rows.map((row) => <tr key={row.id}><td>{row.display_snapshot.attendee_name}<br />{row.display_snapshot.registration_number}</td><td>{mealTime(row.entered_at, event.timezone)}</td><td>{row.exited_at ? mealTime(row.exited_at, event.timezone) : "Inside"}</td></tr>)}</tbody></table></div>}
      </section>}
    </>)}
  </section></main>;
}
