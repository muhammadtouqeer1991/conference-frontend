"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { getApiError } from "@/services/auth";
import { archiveRecord, eventPath, getAllRecords, saveRecord, teamPath } from "@/services/admin-events";
import AppIcon from "@/components/AppIcon";

const emptyCategory = { name: "", description: "", is_active: true };
const emptyVenue = { name: "", city: "", region: "", country: "", address_line: "", timezone: "UTC", status: "active" };
const emptyHall = { name: "", capacity: "", description: "" };
const emptyMember = { name: "", email: "", committee_name: "", position: "" };

function ResourceForm({ title, fields, initial, selected, onSave, onCancel, saving }) {
  const [form, setForm] = useState(selected || initial);
  return <form className="setup-resource-form" onSubmit={async (event) => {
    event.preventDefault();
    if (await onSave(form, selected?.id)) setForm(initial);
  }}>
    <div className="setup-resource-form-heading"><span>{selected ? "EDIT" : "ADD"}</span><h3>{title}</h3></div>
    <div className="setup-resource-form-grid">
    {fields.map(({ name, label, type = "text", required = false, maxLength, options }) => <label key={name}>
      <span className="form-label">{label}</span>
      {options ? <select className="form-select" value={String(form[name])} onChange={(event) => setForm({ ...form, [name]: event.target.value })}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select> : <input className="form-control" type={type} required={required} maxLength={maxLength} min={type === "number" ? 1 : undefined} max={type === "number" ? 1000000 : undefined} value={form[name] ?? ""} onChange={(event) => setForm({ ...form, [name]: event.target.value })} />}
    </label>)}
    </div>
    <div className="setup-resource-form-actions"><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : `Save ${title}`}</button>{selected && <button className="btn btn-outline-secondary" type="button" disabled={saving} onClick={onCancel}>Cancel</button>}</div>
  </form>;
}

function ResourceRows({ records, onEdit, onArchive, description, saving }) {
  return records.length ? <div className="setup-resource-list">{records.map((record) => <article key={record.id} className="setup-resource-row">
    <div className="setup-resource-icon"><AppIcon name="building" /></div>
    <div className="setup-resource-copy"><strong>{record.name}</strong><p>{description(record)}</p></div>
    <div className="setup-resource-actions"><button className="btn btn-sm btn-outline-secondary" disabled={saving} onClick={() => onEdit(record)}>Edit</button><button className="btn btn-sm btn-outline-danger" disabled={saving} onClick={() => onArchive(record)}>Archive</button></div>
  </article>)}</div> : <div className="setup-empty-state"><strong>No records yet</strong><p>Use the form above to add the first one.</p></div>;
}

export default function EventResourcesWorkspacePage({ initialSection = "venues" }) {
  const scope = useAdminEventScope();
  return <EventResourcesWorkspace key={`${scope.teamId}:${scope.eventId}:${initialSection}`} scope={scope} initialSection={initialSection} />;
}

function EventResourcesWorkspace({ scope, initialSection }) {
  const [section] = useState(initialSection === "categories" ? "categories" : initialSection === "committees" ? "committees" : "venues");
  const [categories, setCategories] = useState([]);
  const [venues, setVenues] = useState([]);
  const [members, setMembers] = useState([]);
  const [venueId, setVenueId] = useState("");
  const [halls, setHalls] = useState([]);
  const [editing, setEditing] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const canManage = scope.can("conferences.manage");
  const base = scope.teamId ? teamPath(scope.teamId) : "";
  const paths = {
    category: `${base}/conference-categories`, venue: `${base}/venues`,
    hall: `${base}/venues/${encodeURIComponent(venueId)}/halls`,
    member: scope.eventId ? `${eventPath(scope.teamId, scope.eventId)}/committee-members` : "",
  };
  useEffect(() => {
    if (!scope.teamId || !canManage) return;
    let active = true;
    Promise.all([getAllRecords(`${teamPath(scope.teamId)}/conference-categories`), getAllRecords(`${teamPath(scope.teamId)}/venues`)]).then(([categoryRows, venueRows]) => {
      if (!active) return;
      setCategories(categoryRows); setVenues(venueRows);
      setVenueId((current) => venueRows.some((row) => row.id === current) ? current : venueRows[0]?.id || "");
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [scope.teamId, canManage, revision]);
  useEffect(() => {
    if (!scope.teamId || !venueId || !canManage) return;
    let active = true;
    getAllRecords(`${teamPath(scope.teamId)}/venues/${encodeURIComponent(venueId)}/halls`).then((rows) => { if (active) setHalls(rows); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [scope.teamId, venueId, canManage, revision]);
  useEffect(() => {
    if (!scope.eventId || !canManage) return;
    let active = true;
    getAllRecords(`${eventPath(scope.teamId, scope.eventId)}/committee-members`).then((rows) => { if (active) setMembers(rows); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canManage, revision]);

  async function save(kind, data, id) {
    setSaving(true); setError(""); setNotice("");
    try {
      const payload = { ...data };
      if (kind === "category") payload.is_active = data.is_active === true || data.is_active === "true";
      if (kind === "hall") payload.capacity = data.capacity === "" ? null : Number(data.capacity);
      await saveRecord(paths[kind], id, payload);
      setEditing({}); setRevision((value) => value + 1); setNotice("Saved successfully.");
      return true;
    } catch (failure) { setError(getApiError(failure)); return false; }
    finally { setSaving(false); }
  }
  async function archive(kind, record) {
    if (!window.confirm(`Archive ${record.name}? Existing history will be preserved.`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await archiveRecord(paths[kind], record.id);
      setEditing({}); setRevision((value) => value + 1); setNotice("Archived successfully.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  function form(kind, title, fields, initial) {
    return <ResourceForm key={`${kind}:${editing[kind]?.id || "new"}:${kind === "hall" ? venueId : ""}`} title={title} fields={fields} initial={initial} selected={editing[kind]} saving={saving} onCancel={() => setEditing({})} onSave={(data, id) => save(kind, data, id)} />;
  }
  function rows(kind, records, description) {
    return <ResourceRows records={records} description={description} saving={saving} onEdit={(record) => setEditing({ [kind]: record })} onArchive={(record) => archive(kind, record)} />;
  }
  return <main className="workspace-page">
    <section className="workspace-content container">
      <div className="setup-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> RESOURCES</p><h1>Venue & event setup</h1><p>Prepare the places and classifications used by your events.</p></div><Link className="btn btn-primary" href="/admin/program">Open event program</Link></div>
      <div className="setup-summary-grid">
        <article><span><AppIcon name="building" /></span><div><small>Venues</small><strong>{venues.length}</strong></div></article>
        <article><span><AppIcon name="calendar-check" /></span><div><small>Categories</small><strong>{categories.length}</strong></div></article>
        <article><span><AppIcon name="location-dot" /></span><div><small>Halls</small><strong>{halls.length}</strong></div></article>
        <article><span><AppIcon name="user-doctor" /></span><div><small>Committee members</small><strong>{members.length}</strong></div></article>
      </div>
      <AdminEventScope scope={scope} disabled={saving} />
      {error && <div role="alert" className="alert alert-danger">{error}</div>}
      {notice && <div role="status" className="alert alert-success">{notice}</div>}
      {scope.teamId && !scope.loading && !canManage && <div role="alert" className="alert alert-warning">You need Manage conferences permission for this team.</div>}
      {canManage && base && <>
        <nav className="venue-setup-tabs" aria-label="Setup sections">
          <Link href="/admin/setup" aria-current={section === "venues" ? "page" : undefined}><AppIcon name="building" /><span><strong>Venues & halls</strong><small>Locations and rooms</small></span></Link>
          <Link href="/admin/setup?section=categories" aria-current={section === "categories" ? "page" : undefined}><AppIcon name="calendar-days" /><span><strong>Event categories</strong><small>Classify events</small></span></Link>
          <Link href="/admin/setup?section=committees" aria-current={section === "committees" ? "page" : undefined}><AppIcon name="user-doctor" /><span><strong>Committees</strong><small>Event team roles</small></span></Link>
        </nav>
        {section === "categories" && <section id="categories" className="account-panel d-block mb-4 venue-setup-panel"><span className="eyebrow">OPTIONAL EVENT CLASSIFICATION</span><h2>Event categories</h2><p className="text-secondary">Use categories to classify events, separate from venue and hall capacity.</p>
          {form("category", "category", [{ name: "name", label: "Category name", required: true, maxLength: 120 }, { name: "description", label: "Description", maxLength: 5000 }, { name: "is_active", label: "Availability", options: [["true", "Active"], ["false", "Inactive"]] }], emptyCategory)}
          {rows("category", categories, (item) => item.is_active ? "Active" : "Inactive")}
        </section>}
        {section === "venues" && <section id="venues" className="venue-setup-workspace">
          <article className="account-panel d-block venue-setup-panel">
            <span className="venue-step-number">1</span><span className="eyebrow">COMPANY LOCATION</span><h2>Create or choose a venue</h2><p className="text-secondary">A venue is the event building or property. Add its city, address and timezone once; then reuse it for events.</p>
            {venues.length > 0 && <label className="d-block mb-3">Current venue<select className="form-select mt-2" value={venueId} disabled={saving} onChange={(event) => { setVenueId(event.target.value); setHalls([]); setEditing({}); setError(""); }}>{venues.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.city}, {item.country}</option>)}</select></label>}
            {venues.length > 0 && <div className="venue-selected-summary"><strong>{venues.find((item) => item.id === venueId)?.name}</strong><span>{venues.find((item) => item.id === venueId)?.address_line || "Address not added"}</span><span>{venues.find((item) => item.id === venueId)?.timezone}</span></div>}
            <details className="venue-add-details" open={venues.length === 0 || Boolean(editing.venue)}>
              <summary>{editing.venue ? "Edit selected venue" : venues.length ? "Add another venue" : "Add first venue"}</summary>
              {form("venue", "venue", [
                { name: "name", label: "Venue name", required: true, maxLength: 180 }, { name: "city", label: "City", required: true, maxLength: 100 },
                { name: "region", label: "Province / state / region", maxLength: 100 }, { name: "country", label: "Country", required: true, maxLength: 100 },
                { name: "address_line", label: "Address", maxLength: 255 },
                { name: "timezone", label: "Timezone", required: true, maxLength: 64 },
                { name: "status", label: "Availability", options: [["active", "Active"], ["inactive", "Inactive"]] },
              ], emptyVenue)}
              {venues.length > 0 && rows("venue", venues, (item) => `${item.city}, ${item.country} — ${item.status}`)}
            </details>
          </article>
          <article className="account-panel d-block venue-setup-panel">
            <span className="venue-step-number">2</span><span className="eyebrow">ROOMS INSIDE THIS VENUE</span><h2>Add halls</h2><p className="text-secondary">Halls are physical rooms inside the selected venue. Give each hall a clear name and capacity.</p>
            {!venueId ? <div className="venue-setup-empty"><strong>Create a venue first</strong><p>Step 1 becomes the source for this hall list.</p></div> : <>
              {form("hall", "hall", [{ name: "name", label: "Hall name", required: true, maxLength: 120 }, { name: "capacity", label: "Number of seats (optional)", type: "number" }, { name: "description", label: "Hall description", maxLength: 5000 }], emptyHall)}
              {rows("hall", halls, (item) => item.capacity ? `${item.capacity} seats` : "No seat limit set")}
            </>}
          </article>
          <article className="account-panel d-block venue-setup-panel venue-schedule-step">
            <span className="venue-step-number">3</span><span className="eyebrow">DAY-WISE USE</span><h2>Assign halls in the program</h2><p className="text-secondary">Open the event program and create each session with its date, start/end time and hall. The system blocks overlapping sessions in the same hall.</p><Link className="btn btn-primary" href={scope.eventId ? `/admin/program?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}` : "/admin/program"}>Open event program</Link>
          </article>
        </section>}
        {section === "committees" && <section id="committees" className="account-panel d-block venue-setup-panel"><span className="eyebrow">EVENT TEAM</span><h2>Conference committees</h2><p className="text-secondary">Committee members organize the selected event; this does not grant them account access.</p>
          {!scope.eventId ? <div className="venue-setup-empty"><strong>Select an event first</strong><p>Committees are saved against one conference.</p><Link href="/admin/conferences">Create or select event</Link></div> : <>
            {form("member", "committee member", [
              { name: "name", label: "Member name", required: true, maxLength: 150 }, { name: "email", label: "Member email", type: "email", required: true, maxLength: 254 },
              { name: "committee_name", label: "Committee name", required: true, maxLength: 120 }, { name: "position", label: "Position / responsibility", maxLength: 120 },
            ], emptyMember)}
            {rows("member", members, (item) => `${item.committee_name} - ${item.position || "Member"} - ${item.email}`)}
          </>}
        </section>}
      </>}
    </section></main>;
}
