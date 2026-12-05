"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { validateEventStep } from "@/services/event-setup";

const steps = ["Event details", "Dates & location", "Registration", "Review & save"];

export default function EventSetupForm({ form, setForm, categories, venues, teamName, isSaving, onSubmit, onCancel }) {
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const headingRef = useRef(null);
  const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const update = (field, value) => {
    setForm({ ...form, [field]: value });
    setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const fieldProps = (field) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `event-error-${field}` : undefined,
  });
  const feedback = (field) => errors[field] && <p id={`event-error-${field}`} className="text-danger small mb-0 mt-1">{errors[field]}</p>;
  function moveTo(next) {
    setStep(next);
    setErrors({});
    requestAnimationFrame(() => headingRef.current?.focus());
  }
  function handleContinue(event) {
    event.preventDefault();
    const nextErrors = validateEventStep(form, step);
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    if (step < 3) {
      moveTo(step + 1);
      return;
    }
    for (let index = 0; index < 3; index += 1) {
      const validation = validateEventStep(form, index);
      if (Object.keys(validation).length) {
        setStep(index);
        setErrors(validation);
        requestAnimationFrame(() => headingRef.current?.focus());
        return;
      }
    }
    onSubmit(event);
  }
  function displayDate(value) {
    return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: browserTimezone }) : "Not set";
  }

  return (
    <form className="event-setup-form account-panel d-block mb-4" onSubmit={handleContinue} noValidate>
      <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
        <div><span className="eyebrow">CREATE EVENT</span><h2 ref={headingRef} tabIndex={-1}>{steps[step]}</h2><p className="text-secondary mb-0">For {teamName}. Your entries stay here while you move between steps.</p></div>
        <span className="role-tag align-self-start">Step {step + 1} of 4</span>
      </div>
      <ol className="event-steps" aria-label="Event setup progress">
        {steps.map((title, index) => <li key={title} aria-current={index === step ? "step" : undefined}><span>{index + 1}</span>{title}</li>)}
      </ol>
      <fieldset disabled={isSaving}>
        <legend className="visually-hidden">{steps[step]}</legend>
        {step === 0 && <div className="row g-3">
          <div className="col-md-8"><label className="form-label" htmlFor="conferenceName">Event name (required)</label><input id="conferenceName" className="form-control" maxLength={200} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Annual Medical Conference 2027" {...fieldProps("name")} />{feedback("name")}</div>
          <div className="col-md-4"><label className="form-label" htmlFor="conferenceCategory">Event category (optional)</label><select id="conferenceCategory" className="form-select" value={form.category_id} onChange={(event) => update("category_id", event.target.value)}><option value="">No category yet</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><small className="text-secondary">Manage categories in <Link href="/admin/setup">Venue & category setup</Link>.</small></div>
          <div className="col-12"><label className="form-label" htmlFor="conferenceDescription">About the event (optional)</label><textarea id="conferenceDescription" className="form-control" rows={4} maxLength={20000} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="What will attendees learn? Who should attend?" /></div>
        </div>}
        {step === 1 && <div className="row g-3">
          <div className="col-12"><p className="form-flow-note">Enter all times in your browser timezone: <strong>{browserTimezone}</strong>. The event timezone below controls how the event is displayed; changing it does not change these input times.</p></div>
          <div className="col-md-6"><label className="form-label" htmlFor="conferenceStart">Event starts (required)</label><input id="conferenceStart" className="form-control" type="datetime-local" value={form.starts_at} onChange={(event) => update("starts_at", event.target.value)} {...fieldProps("starts_at")} />{feedback("starts_at")}</div>
          <div className="col-md-6"><label className="form-label" htmlFor="conferenceEnd">Event ends (required)</label><input id="conferenceEnd" className="form-control" type="datetime-local" value={form.ends_at} onChange={(event) => update("ends_at", event.target.value)} {...fieldProps("ends_at")} />{feedback("ends_at")}</div>
          <div className="col-md-6"><label className="form-label" htmlFor="conferenceVenue">Venue (optional)</label><select id="conferenceVenue" className="form-select" value={form.venue_id} onChange={(event) => update("venue_id", event.target.value)}><option value="">Venue to be confirmed</option>{venues.map((venue) => <option value={venue.id} key={venue.id}>{venue.name}</option>)}</select><small className="text-secondary">Need a venue? <Link href="/admin/setup">Open venue setup</Link>.</small></div>
          <div className="col-md-6"><label className="form-label" htmlFor="conferenceTimezone">Event display timezone (required)</label><input id="conferenceTimezone" className="form-control" list="event-timezones" value={form.timezone} onChange={(event) => update("timezone", event.target.value)} {...fieldProps("timezone")} /><datalist id="event-timezones">{[...new Set([browserTimezone, "Asia/Karachi", "UTC", "Asia/Dubai", "Europe/London"])].map((timezone) => <option key={timezone} value={timezone} />)}</datalist>{feedback("timezone")}</div>
        </div>}
        {step === 2 && <div className="row g-3">
          <div className="col-12"><label className="d-flex align-items-center gap-2"><input type="checkbox" checked={form.requires_payment !== false} onChange={(event) => update("requires_payment", event.target.checked)} />Require payment before issuing an entry pass</label><small className="text-secondary">OFF: approved attendees get a QR pass without payment, even for fee-based categories. Their invoices remain unpaid. This policy is saved when each attendee applies.</small></div>
          <div className="col-12"><p className="form-flow-note">Set when attendees can apply. After saving, add registration categories and fees. A published event without an active category cannot accept registrations.</p></div>
          <div className="col-md-6"><label className="form-label" htmlFor="registrationOpens">Registration opens (optional)</label><input id="registrationOpens" className="form-control" type="datetime-local" value={form.registration_opens_at} onChange={(event) => update("registration_opens_at", event.target.value)} {...fieldProps("registration_opens_at")} />{feedback("registration_opens_at")}<small className="text-secondary">Blank: no opening-date restriction.</small></div>
          <div className="col-md-6"><label className="form-label" htmlFor="registrationCloses">Registration closes (optional)</label><input id="registrationCloses" className="form-control" type="datetime-local" value={form.registration_closes_at} onChange={(event) => update("registration_closes_at", event.target.value)} {...fieldProps("registration_closes_at")} />{feedback("registration_closes_at")}<small className="text-secondary">Blank: applications close when the event starts. Times use {browserTimezone}.</small></div>
          <div className="col-md-6"><label className="form-label" htmlFor="conferenceCurrency">Fee currency (required)</label><input id="conferenceCurrency" className="form-control" maxLength={3} value={form.currency} onChange={(event) => update("currency", event.target.value.toUpperCase())} placeholder="PKR" {...fieldProps("currency")} />{feedback("currency")}</div>
          <div className="col-md-6"><label className="form-label" htmlFor="conferenceCapacity">Maximum attendees (optional)</label><input id="conferenceCapacity" className="form-control" type="number" min={1} max={10000000} step={1} value={form.capacity} onChange={(event) => update("capacity", event.target.value)} placeholder="Leave blank for no overall limit" {...fieldProps("capacity")} />{feedback("capacity")}</div>
        </div>}
        {step === 3 && <>
          <dl className="event-review">
            <div><dt>Event team</dt><dd>{teamName}</dd></div><div><dt>Event</dt><dd>{form.name}</dd></div>
            <div><dt>Category</dt><dd>{categories.find((item) => item.id === form.category_id)?.name || "Not assigned"}</dd></div><div><dt>Venue</dt><dd>{venues.find((item) => item.id === form.venue_id)?.name || "To be confirmed"}</dd></div>
            <div><dt>Starts ({browserTimezone})</dt><dd>{displayDate(form.starts_at)}</dd></div><div><dt>Ends ({browserTimezone})</dt><dd>{displayDate(form.ends_at)}</dd></div>
            <div><dt>Registration opens</dt><dd>{form.registration_opens_at ? displayDate(form.registration_opens_at) : "No opening-date restriction"}</dd></div><div><dt>Registration closes</dt><dd>{form.registration_closes_at ? displayDate(form.registration_closes_at) : "At event start"}</dd></div>
            <div><dt>Display timezone</dt><dd>{form.timezone}</dd></div><div><dt>Fees / attendee limit</dt><dd>{form.currency} / {form.capacity || "No overall limit"}</dd></div>
            <div><dt>Payment required for pass</dt><dd>{form.requires_payment !== false ? "Yes - verify payment first (free registrations are exempt)" : "No - issue pass on approval, keep invoice unpaid"}</dd></div>
            {form.description && <div className="event-review-wide"><dt>About the event</dt><dd>{form.description}</dd></div>}
          </dl>
          <label className="form-label" htmlFor="conferenceStatus">Save as</label>
          <select id="conferenceStatus" className="form-select mb-2" value={form.status} onChange={(event) => update("status", event.target.value)}><option value="draft">Draft - keep private while setting up</option><option value="published">Published - show on the public event list</option></select>
          <p className="form-flow-note">{form.status === "draft" ? "Recommended: save a draft, add registration categories and fees, then publish." : "This event will be public immediately. Add an active registration category next so attendees can apply. Published does not mean the event is currently running."}</p>
        </>}
      </fieldset>
      <div className="event-form-actions">
        <button className="btn btn-outline-secondary" type="button" disabled={isSaving} onClick={onCancel}>Cancel setup</button>
        <div className="d-flex gap-2">
          {step > 0 && <button className="btn btn-outline-secondary" type="button" disabled={isSaving} onClick={() => moveTo(step - 1)}>Back</button>}
          <button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving event..." : step < 3 ? "Continue" : form.status === "draft" ? "Save draft event" : "Publish event"}</button>
        </div>
      </div>
    </form>
  );
}
