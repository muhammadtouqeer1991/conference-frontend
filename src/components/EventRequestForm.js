"use client";

import { useEffect, useRef, useState } from "react";
import { getApiError } from "@/services/auth";
import { getOrganizations } from "@/services/conferences";
import useEventSession from "@/services/use-event-session";
import AppIcon from "@/components/AppIcon";
import { eventServices, getEventTypes, MAX_CLIENT_BUDGET, budgetRange, formatBudgetMoney, budgetStops, BUDGET_SLIDER_MAX, budgetToPosition, positionToBudget, participantLabels, briefOptions, requirementsFromForm } from "@/services/client-planning";

export const initialEventRequestForm = {
  title: "", event_type: "", organization_id: "", organization_name: "", phone: "", city: "", preferred_venue: "",
  expected_attendees: "", purpose: "", preferred_starts_at: "", preferred_ends_at: "",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, currency: "PKR",
  budget_min: "", budget_max: "", requirements: [], additional_notes: "", consented: false,
  client_brief: {
    participants: { local_delegates: "0", international_delegates: "0", speakers: "0", vip_guests: "0" },
    target_audience: "", registration_options: [], registration_fee: "undecided",
    audio_visual: [], branding: [], accommodation: false,
  },
};

function BriefSummary({ brief }) {
  return <>
    <h3>Audience & registration</h3>
    <p>Target audience: {brief.target_audience}</p>
    <ul>{participantLabels.map(([key, label]) => <li key={key}>{label}: {brief.participants[key]}</li>)}</ul>
    <p>Registration fee: {brief.registration_fee}. Accommodation: {brief.accommodation ? "Yes" : "No"}.</p>
    {Object.entries(briefOptions).map(([key, options]) => <p key={key}><strong>{key.replaceAll("_", " ")}:</strong> {options.filter(([value]) => brief[key].includes(value)).map(([, label]) => label).join(", ") || "Not requested"}</p>)}
  </>;
}

function BudgetSlider({ minimum, maximum, currency, onChange }) {
  const lower = Math.max(0, Math.min(MAX_CLIENT_BUDGET, Number(minimum) || 0));
  const upper = maximum === "" ? MAX_CLIENT_BUDGET : Math.max(lower, Math.min(MAX_CLIENT_BUDGET, Number(maximum) || 0));
  const lowerPosition = budgetToPosition(lower);
  const upperPosition = budgetToPosition(upper);
  const display = (value) => formatBudgetMoney(value * 100, currency);
  function moveHandle(handle, position) {
    const amount = positionToBudget(position);
    if (handle === "minimum") onChange(String(Math.min(amount, upper)), maximum === "" ? String(upper) : maximum);
    else onChange(minimum === "" ? String(lower) : minimum, String(Math.max(amount, lower)));
  }
  function keyMove(event, handle, position) {
    if (["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? BUDGET_SLIDER_MAX : position + (["ArrowLeft", "ArrowDown"].includes(event.key) ? -1 : 1);
      moveHandle(handle, next);
    }
  }
  return <fieldset className="planning-budget-control">
    <legend className="h6">Budget range</legend>
    <div className="planning-budget-values"><span>Minimum: <strong>{minimum === "" ? "Undecided" : display(lower)}</strong></span><span>Maximum: <strong>{maximum === "" ? "Undecided" : display(upper)}</strong></span></div>
    <div className={`planning-budget-slider${upperPosition - lowerPosition < BUDGET_SLIDER_MAX * .12 ? " planning-budget-handles-close" : ""}`}>
      <div className="planning-budget-track" aria-hidden="true"><div className="planning-budget-selection" style={{ left: `${lowerPosition / BUDGET_SLIDER_MAX * 100}%`, right: `${100 - upperPosition / BUDGET_SLIDER_MAX * 100}%` }} /></div>
      <input className="planning-budget-handle planning-budget-minimum" aria-label="Minimum budget range" aria-valuetext={minimum === "" ? "Undecided" : display(lower)} type="range" min={0} max={BUDGET_SLIDER_MAX} step="any" value={lowerPosition} onKeyDown={(event) => keyMove(event, "minimum", lowerPosition)} onChange={(event) => moveHandle("minimum", Number(event.target.value))} />
      <input className="planning-budget-handle planning-budget-maximum" aria-label="Maximum budget range" aria-valuetext={maximum === "" ? "Undecided" : display(upper)} type="range" min={0} max={BUDGET_SLIDER_MAX} step="any" value={upperPosition} onKeyDown={(event) => keyMove(event, "maximum", upperPosition)} onChange={(event) => moveHandle("maximum", Number(event.target.value))} />
    </div>
    <div className="planning-budget-values text-secondary"><span>{display(0)}</span><span>{display(MAX_CLIENT_BUDGET)}</span></div>
    <div className="planning-budget-presets" aria-label="Budget scale amounts">{budgetStops.slice(1).map((amount) => <span key={amount}>{display(amount)}</span>)}</div>
    <p className="small text-secondary mt-2 mb-0">Non-linear scale gives smaller budgets more space. Drag either handle or use arrow keys; type exact amounts above. Lakh = 100,000; crore = 10,000,000.</p>
  </fieldset>;
}

export default function EventRequestForm({ form, setForm, saving, onSubmit, onCancel }) {
  const [step, setStep] = useState(0);
  const { user } = useEventSession();
  const [organizations, setOrganizations] = useState([]);
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [organizationsError, setOrganizationsError] = useState("");
  const [organizationsAttempt, setOrganizationsAttempt] = useState(0);
  const stepHeading = useRef(null);
  const errorMessage = useRef(null);
  const previousStep = useRef(0);
  const [error, setError] = useState("");
  const [eventTypes, setEventTypes] = useState([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesError, setTypesError] = useState("");
  const [typesAttempt, setTypesAttempt] = useState(0);
  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step;
      stepHeading.current?.focus();
    }
  }, [step]);
  useEffect(() => {
    if (error) errorMessage.current?.focus();
  }, [error]);
  useEffect(() => {
    let active = true;
    getEventTypes().then((types) => {
      if (active) { setEventTypes(types); setTypesError(""); }
    }).catch((failure) => {
      if (active) setTypesError(getApiError(failure));
    }).finally(() => { if (active) setTypesLoading(false); });
    return () => { active = false; };
  }, [typesAttempt]);
  useEffect(() => {
    let active = true;
    getOrganizations().then((rows) => {
      if (active) { setOrganizations(rows); setOrganizationsError(""); }
    }).catch((failure) => {
      if (active) setOrganizationsError(getApiError(failure));
    }).finally(() => {
      if (active) setOrganizationsLoading(false);
    });
    return () => { active = false; };
  }, [organizationsAttempt]);
  const update = (key, value) => setForm({ ...form, [key]: value });
  const updateBrief = (key, value) => update("client_brief", { ...form.client_brief, [key]: value });
  const reviewedBudget = step === 2 ? budgetRange(form.budget_min, form.budget_max) : null;
  function submit(event) {
    event.preventDefault(); setError("");
    if (user?.organizations?.some((organization) => organization.role === "conference-organizer") && !form.organization_id) {
      setError("Choose the company that will organize this requirement."); return;
    }
    if (typesLoading || typesError || !eventTypes.some((type) => type.slug === form.event_type)) {
      setError("Choose an available event type before continuing."); return;
    }
    if (step === 1 && !requirementsFromForm(form).length) { setError("Select at least one registration, audio visual, branding, accommodation, or service requirement."); return; }
    if (step === 1) {
      try { budgetRange(form.budget_min, form.budget_max); }
      catch (failure) { setError(failure.message); return; }
    }
    if (step < 2) { setStep(step + 1); return; }
    onSubmit(form);
  }
  const companyAdmin = Boolean(user?.organizations?.some((organization) => organization.role === "conference-organizer"));
  const superAdmin = Boolean(user?.roles?.includes("super-admin"));
  const linkedOrganizations = companyAdmin || superAdmin ? organizations.filter((organization) => organization.status === "active") : [];
  const fixedOrganization = companyAdmin && linkedOrganizations.length === 1 ? linkedOrganizations[0] : null;
  useEffect(() => {
    if (!fixedOrganization || (form.organization_id === fixedOrganization.id && form.organization_name === fixedOrganization.name)) return;
    setForm((current) => ({ ...current, organization_id: fixedOrganization.id, organization_name: fixedOrganization.name }));
  }, [fixedOrganization, form.organization_id, form.organization_name, setForm]);
  return <form className="account-panel d-block planning-form mb-4" onSubmit={submit}>
    <p className="planning-step-indicator">Step {step + 1} of 3</p>
    <h2 ref={stepHeading} tabIndex={-1}>{["Event details", "Services & budget", "Review & send"][step]}</h2>
    <p className="text-secondary">Tell us what you want organized. This is a client request, not delegate registration or a public event.</p>
    {step === 0 && <p className="text-secondary">Please complete all fields unless marked optional.</p>}
    {error && <div ref={errorMessage} tabIndex={-1} className="alert alert-danger" role="alert">{error}</div>}
    {typesError && <div className="alert alert-danger" role="alert">Event types could not be loaded: {typesError}<button type="button" className="btn btn-outline-secondary ms-2" disabled={saving || typesLoading} onClick={() => { setTypesLoading(true); setTypesAttempt((value) => value + 1); }}>Retry event types</button></div>}
    {!typesLoading && !typesError && !eventTypes.length && <p className="alert alert-warning" role="alert">No event types are currently available. Please contact the organizing team.</p>}
    <fieldset disabled={saving}><legend className="visually-hidden">Event request step {step + 1}</legend>
      {step === 0 && <div className="row g-3">
        <label className="col-md-6">Event name<input className="form-control mt-2" required maxLength={200} value={form.title} onChange={(event) => update("title", event.target.value)} /></label>
        {(companyAdmin || superAdmin) && organizationsLoading ? <div className="col-md-6"><p role="status" className="mb-0">Loading companies...</p></div> : (companyAdmin || superAdmin) && organizationsError ? <div className="col-md-6"><p role="alert" className="alert alert-danger">Companies could not be loaded: {organizationsError}</p><button type="button" className="btn btn-outline-secondary" onClick={() => { setOrganizationsLoading(true); setOrganizationsError(""); setOrganizationsAttempt((value) => value + 1); }}>Retry companies</button></div> : fixedOrganization ? <div className="col-md-6"><span className="form-label">Company</span><div className="company-fixed-selection"><AppIcon name="building" /><strong>{fixedOrganization.name}</strong><small>Selected from your login</small></div></div> : linkedOrganizations.length ? <label className="col-md-6">Submitting company<select className="form-select mt-2" required value={form.organization_id} onChange={(event) => {
          const organization = linkedOrganizations.find((item) => item.id === event.target.value);
          setForm({ ...form, organization_id: event.target.value, organization_name: organization?.name || "" });
        }}><option value="">Choose your company</option>{linkedOrganizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label> : companyAdmin ? <div className="col-md-6"><p className="alert alert-info mb-0">You are not assigned to an active company. Ask Super Admin to assign an event team before submitting.</p></div> : <label className="col-md-6">Your company / institution<input className="form-control mt-2" required maxLength={180} value={form.organization_name} onChange={(event) => update("organization_name", event.target.value)} /></label>}
        {[["phone", "Contact phone", 32], ["city", "Preferred city", 100]].map(([key, label, max]) => <label key={key} className="col-md-6">{label}<input className="form-control mt-2" required maxLength={max} value={form[key]} onChange={(event) => update(key, event.target.value)} /></label>)}
        <label className="col-md-6">Event type<select className="form-select mt-2" required disabled={typesLoading || Boolean(typesError)} value={form.event_type} onChange={(event) => update("event_type", event.target.value)}><option value="">{typesLoading ? "Loading event types..." : "Choose event type"}</option>{eventTypes.map((type) => <option key={type.slug} value={type.slug}>{type.name}</option>)}</select></label>
        <label className="col-md-6">Expected attendees<input className="form-control mt-2" type="number" min={1} max={10000000} required value={form.expected_attendees} onChange={(event) => update("expected_attendees", event.target.value)} /></label>
        <h3 className="col-12 mt-4">Participant breakdown</h3>
        <p className="col-12 small text-secondary mb-0">Enter estimated counts; use 0 if none are expected. These categories may overlap.</p>
        {participantLabels.map(([key, label]) => <label key={key} className="col-md-3">{label}<input className="form-control mt-2" type="number" required min={0} max={10000000} value={form.client_brief.participants[key]} onChange={(event) => updateBrief("participants", { ...form.client_brief.participants, [key]: event.target.value })} /></label>)}
        <label className="col-12">Target audience<textarea className="form-control mt-2" required maxLength={2000} value={form.client_brief.target_audience} onChange={(event) => updateBrief("target_audience", event.target.value)} /></label>
        <label className="col-12">Purpose / what you want to achieve<textarea className="form-control mt-2" required minLength={10} maxLength={5000} value={form.purpose} onChange={(event) => update("purpose", event.target.value)} /></label>
        <label className="col-md-6">Preferred start (optional)<input className="form-control mt-2" type="datetime-local" required={Boolean(form.preferred_ends_at)} value={form.preferred_starts_at} onChange={(event) => update("preferred_starts_at", event.target.value)} /></label>
        <label className="col-md-6">Preferred end (optional)<input className="form-control mt-2" type="datetime-local" required={Boolean(form.preferred_starts_at)} value={form.preferred_ends_at} onChange={(event) => update("preferred_ends_at", event.target.value)} /></label>
        <p className="small text-secondary mb-0">Date inputs use your browser timezone. Leave both blank if dates are not decided.</p>
        <label className="col-md-6">Event display timezone<input className="form-control mt-2" required maxLength={64} value={form.timezone} onChange={(event) => update("timezone", event.target.value)} /></label>
        <label className="col-md-6">Preferred venue (optional)<input className="form-control mt-2" maxLength={200} value={form.preferred_venue} onChange={(event) => update("preferred_venue", event.target.value)} /></label>
      </div>}
      {step === 1 && <>
        {Object.entries(briefOptions).map(([key, options]) => <fieldset className="mb-4" key={key}><legend className="h5">{({ registration_options: "Registration requirements", audio_visual: "Audio visual requirements", branding: "Branding requirements" })[key]}</legend><div className="d-flex flex-wrap gap-3">{options.map(([value, label]) => <label className="d-flex gap-2" key={value}><input type="checkbox" checked={form.client_brief[key].includes(value)} onChange={(event) => updateBrief(key, event.target.checked ? [...form.client_brief[key], value] : form.client_brief[key].filter((item) => item !== value))} />{label}</label>)}</div></fieldset>)}
        <label className="d-block mb-4">Paid / free registration<select className="form-select mt-2" value={form.client_brief.registration_fee} onChange={(event) => updateBrief("registration_fee", event.target.value)}><option value="undecided">To be discussed</option><option value="paid">Paid</option><option value="free">Free</option></select></label>
        <fieldset className="mb-4"><legend className="h5">Accommodation requirements</legend><div className="d-flex gap-3">{[true, false].map((value) => <label className="d-flex gap-2" key={String(value)}><input type="radio" name="accommodation" checked={form.client_brief.accommodation === value} onChange={() => setForm({ ...form, client_brief: { ...form.client_brief, accommodation: value }, requirements: value ? [...form.requirements, { service: "hotels", details: "" }] : form.requirements.filter((item) => item.service !== "hotels") })} />{value ? "Yes" : "No"}</label>)}</div>{form.client_brief.accommodation && <label className="d-block mt-3">Accommodation details<textarea className="form-control mt-2" required minLength={3} maxLength={2000} value={form.requirements.find((item) => item.service === "hotels")?.details || ""} onChange={(event) => update("requirements", form.requirements.map((item) => item.service === "hotels" ? { ...item, details: event.target.value } : item))} /></label>}</fieldset>
        <p>Choose the arrangements you need, then add quantities, preferences and responsibilities.</p>
        <div className="planning-service-grid">{eventServices.filter(([service]) => service !== "hotels").map(([service, label, help]) => {
          const selected = form.requirements.find((item) => item.service === service);
          return <div className="planning-service" key={service}><label className="d-flex gap-2"><input type="checkbox" checked={Boolean(selected)} onChange={(event) => update("requirements", event.target.checked ? [...form.requirements, { service, details: "" }] : form.requirements.filter((item) => item.service !== service))} />{label}</label>
            {selected && <label className="d-block mt-2"><span className="small text-secondary">{help}</span><textarea aria-label={`${label} details`} className="form-control mt-2" required minLength={3} maxLength={2000} value={selected.details} onChange={(event) => update("requirements", form.requirements.map((item) => item.service === service ? { ...item, details: event.target.value } : item))} /></label>}
          </div>;
        })}</div>
        <h3 className="mt-4">Estimated budget range (optional)</h3><p className="text-secondary">Choose minimum and maximum amounts from 0 to 1,000,000,000,000 (1 trillion), or type an exact amount with up to two decimal places. Leave amounts blank if undecided. This budget is separate from attendee registration fees.</p>
        <div className="row g-3">
          <label className="col-md-4">Currency<input className="form-control mt-2" required pattern="[A-Z]{3}" maxLength={3} value={form.currency} onChange={(event) => update("currency", event.target.value.toUpperCase())} /></label>
          {[["budget_min", "Minimum budget"], ["budget_max", "Maximum budget"]].map(([key, label]) => <div className="col-md-4" key={key}>
            <label className="d-block">{label}<input className="form-control mt-2" type="number" min={0} max={MAX_CLIENT_BUDGET} step="0.01" inputMode="decimal" placeholder="Undecided" value={form[key]} onChange={(event) => update(key, event.target.value)} /></label>
          </div>)}
          <div className="col-12"><BudgetSlider minimum={form.budget_min} maximum={form.budget_max} currency={form.currency} onChange={(minimum, maximum) => setForm((current) => ({ ...current, budget_min: minimum, budget_max: maximum }))} /></div>
          <label className="col-12">Special instructions / compliance requirements<textarea className="form-control mt-2" maxLength={5000} value={form.additional_notes} onChange={(event) => update("additional_notes", event.target.value)} /></label>
        </div>
      </>}
      {step === 2 && <>
        <dl className="planning-summary"><div><dt>Event</dt><dd>{form.title} ({eventTypes.find((type) => type.slug === form.event_type)?.name})</dd></div><div><dt>Organization</dt><dd>{form.organization_name} / {form.phone}</dd></div><div><dt>Location / attendees</dt><dd>{form.city} / {form.expected_attendees} attendees</dd></div><div><dt>Budget range ({form.currency})</dt><dd>{formatBudgetMoney(reviewedBudget.budget_min_minor, form.currency)} to {formatBudgetMoney(reviewedBudget.budget_max_minor, form.currency)}</dd></div></dl>
        <p className="planning-prewrap">{form.purpose}</p>
        <BriefSummary brief={form.client_brief} />
        <ul>{requirementsFromForm(form).map((item) => <li key={item.service}><strong>{eventServices.find(([key]) => key === item.service)[1]}</strong><p className="planning-prewrap">{item.details}</p></li>)}</ul>
        <label className="d-flex gap-2"><input type="checkbox" required checked={form.consented} onChange={(event) => update("consented", event.target.checked)} />I confirm these requirements and allow the organizing team to contact me about this request.</label>
        <p className="text-secondary mt-3">Next: requirements discussion, an itemized quotation, your approval, then private event setup. No event or payment is created by submitting this form.</p>
      </>}
    </fieldset>
    <div className="d-flex flex-wrap justify-content-between gap-2 mt-4"><button className="btn btn-outline-secondary" type="button" disabled={saving} onClick={onCancel}>Cancel request</button><div className="d-flex gap-2">{step > 0 && <button className="btn btn-outline-secondary" type="button" disabled={saving} onClick={() => { setError(""); setStep(step - 1); }}>Back</button>}<button className="btn btn-primary" disabled={saving || typesLoading || Boolean(typesError) || !eventTypes.length}>{saving ? "Sending..." : step < 2 ? "Continue" : "Send event request"}</button></div></div>
  </form>;
}
