"use client";

import { useState } from "react";
import Link from "next/link";
import { localDateInput } from "@/services/client-planning-input";
import { draftSetupPayload, validateEventStep } from "@/services/event-setup";

export default function DraftSetupForm({ conference, venues, saving, error, onSave, onCancel }) {
  const [form, setForm] = useState(() => {
    const opens = localDateInput(conference.registration_opens_at);
    const closes = localDateInput(conference.registration_closes_at);
    return { venue_id: conference.venue?.id || "", registration_opens_at: opens, registration_closes_at: closes,
      registration_opens_at_initial: opens, registration_closes_at_initial: closes };
  });
  const [errors, setErrors] = useState({});
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }
  function setCloseAtEventStart() {
    const start = new Date(conference.starts_at);
    if (!Number.isFinite(start.getTime())) return;
    start.setMinutes(start.getMinutes() - 1);
    update("registration_closes_at", new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
  }
  const closeIsPast = form.registration_closes_at && Date.parse(form.registration_closes_at) < Date.now();
  function submit(event) {
    event.preventDefault();
    const validation = validateEventStep({
      starts_at: conference.starts_at, currency: conference.currency, capacity: "",
      registration_opens_at: form.registration_opens_at === form.registration_opens_at_initial ? conference.registration_opens_at || "" : form.registration_opens_at,
      registration_closes_at: form.registration_closes_at === form.registration_closes_at_initial ? conference.registration_closes_at || "" : form.registration_closes_at,
    }, 2);
    setErrors(validation);
    if (!Object.keys(validation).length) onSave(draftSetupPayload(form, conference));
  }
  return <form className="workspace-inline-form mb-0" onSubmit={submit} noValidate>
    <h2>Step 1: Venue & registration dates</h2>
    <p>Choose a venue and, if needed, when delegates can register. The accepted event dates and quotation remain unchanged.</p>
    {!venues.length && <div className="alert alert-warning" role="alert">No active venue exists yet. <Link href="/admin/setup">Create a venue and halls</Link> before assigning rooms to sessions.</div>}
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    <fieldset disabled={saving}>
      <legend className="visually-hidden">Draft event details</legend>
      <div className="row g-3">
        <label className="col-md-4">Venue (optional)
          <select className="form-select mt-2" value={form.venue_id} onChange={(event) => update("venue_id", event.target.value)}>
            <option value="">Venue to be confirmed</option>
            {conference.venue && !venues.some((venue) => venue.id === conference.venue.id) && <option value={conference.venue.id}>{conference.venue.name} (current)</option>}
            {venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}
          </select>
          <small className="text-secondary">Need a new venue? <Link href="/admin/setup">Open venue setup</Link>.</small>
        </label>
        {["registration_opens_at", "registration_closes_at"].map((field) => <label className="col-md-4" key={field}>
          {field === "registration_opens_at" ? "Registration opens (optional)" : "Registration closes (optional)"}
          <input className="form-control mt-2" type="datetime-local" value={form[field]} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `draft-${field}-error` : undefined} onChange={(event) => update(field, event.target.value)} />
          {errors[field] && <small id={`draft-${field}-error`} className="text-danger d-block">{errors[field]}</small>}
          <small className="text-secondary">{field === "registration_opens_at" ? "Blank: no opening restriction." : "Blank: closes when the event starts."}</small>
        </label>)}
      </div>
      {closeIsPast && <div className="alert alert-warning mt-3" role="alert">
        The current closing time has already passed. Registration will remain hidden until you save a future closing time.
      </div>}
      <p className="small text-secondary mt-3">Enter registration times in your browser timezone: {timezone}. {conference.status === "draft" ? "Saving keeps this event private." : "Changes apply to this published event."}</p>
      <div className="d-flex flex-wrap gap-2">
        <button className="btn btn-primary" type="submit">{saving ? "Saving..." : "Save and continue to registration categories"}</button>
        <button className="btn btn-outline-secondary" type="button" onClick={setCloseAtEventStart}>Keep open until just before the event starts</button>
        <button className="btn btn-outline-secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}
