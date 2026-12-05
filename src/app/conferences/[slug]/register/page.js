"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import EventSiteHeader from "@/components/EventSiteHeader";
import AppIcon from "@/components/AppIcon";
import RegistrationIdentityFields, { emptyRegistrationIdentity } from "@/components/RegistrationIdentityFields";
import RegistrationPricing from "@/components/RegistrationPricing";
import useEventSession from "@/services/use-event-session";
import { getApiError } from "@/services/auth";
import { getPublicConference, getPublicDelegateCategories } from "@/services/conferences";
import { submitRegistration } from "@/services/registrations";
import { formatMinorMoney } from "@/services/money";
import { registrationUnavailableReason } from "@/services/registration-availability";
import "@/app/home.css";
import "@/app/delegate-registration.css";

const initialForm = {
  ...emptyRegistrationIdentity,
  delegate_category_id: "",
  professional_title: "",
  specialty: "",
  organization_name: "",
  phone: "",
  consent_accepted: false,
};

function eventDate(value, timezone) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }) : "Not restricted";
}

export default function DelegateRegistrationPage() {
  return <Suspense fallback={<div className="organization-home delegate-registration"><EventSiteHeader /><main className="container delegate-registration-main"><p role="status">Loading event registration...</p></main></div>}><DelegateRegistrationRoute /></Suspense>;
}

function DelegateRegistrationRoute() {
  const { slug } = useParams();
  const session = useEventSession();
  return <DelegateRegistration key={`${slug}:${session.user?.id || "guest"}`} slug={slug} />;
}

function DelegateRegistration({ slug }) {
  const router = useRouter();
  const session = useEventSession();
  const [conference, setConference] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [registration, setRegistration] = useState(null);
  const [now, setNow] = useState(0);
  const registrationPath = `/conferences/${encodeURIComponent(slug)}/register`;
  const loginPath = `/login?redirect=${encodeURIComponent(registrationPath)}`;

  useEffect(() => {
    let active = true;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    Promise.all([getPublicConference(slug), getPublicDelegateCategories(slug)])
      .then(([event, options]) => {
        if (!active) return;
        setConference(event);
        setCategories(options);
        setForm({ ...initialForm, delegate_category_id: options.find((category) => category.is_active !== false && category.available !== false)?.id || "" });
        setNow(Date.now());
        setLoadError("");
      })
      .catch((failure) => { if (active) setLoadError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; clearInterval(timer); };
  }, [slug, attempt]);

  const selectedCategory = categories.find((category) => category.id === form.delegate_category_id);
  const unavailable = conference ? registrationUnavailableReason(conference, categories, now) : "";

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!session.user) { router.push(loginPath); return; }
    setSaving(true);
    try {
      const saved = await submitRegistration(slug, form);
      setRegistration(saved);
      setForm(initialForm);
    } catch (failure) {
      if (failure.response?.status === 401) router.push(loginPath);
      else setError(getApiError(failure));
    } finally { setSaving(false); }
  }

  return <div className="organization-home delegate-registration">
    <a className="home-skip-link" href="#delegate-content">Skip to registration</a>
    <EventSiteHeader />
    <main className="container delegate-registration-main" id="delegate-content">
      <Link className="delegate-back-link" href={`/conferences/${encodeURIComponent(slug)}`}><AppIcon name="arrow-left" /> Back to event details</Link>
      {loading ? <div className="delegate-registration-card" role="status">Loading event registration...</div> : loadError ? <section className="delegate-registration-card">
        <h1>Registration unavailable</h1>
        <div className="alert alert-danger" role="alert">{loadError}</div>
        <button className="btn btn-outline-secondary" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>
      </section> : conference && <div className="delegate-registration-layout">
        <aside className="delegate-registration-summary" aria-label="Event and registration journey">
          <span className="eyebrow">THE EVENT STORIES</span>
          <p className="delegate-organizer">Organized by <strong>{conference.organization?.name}</strong></p>
          <h2>{conference.name}</h2>
          <p className="delegate-event-date"><AppIcon name="calendar-days" />{eventDate(conference.starts_at, conference.timezone)}</p>
          <p className="delegate-event-timezone">{conference.timezone}</p>
          {conference.venue && <p><AppIcon name="location-dot" /> {conference.venue.name}{conference.venue.city ? `, ${conference.venue.city}` : ""}</p>}
          <div className="delegate-registration-window">
            <h3>Registration dates</h3>
            <p><span>Opens</span><strong>{eventDate(conference.registration_opens_at, conference.timezone)}</strong></p>
            <p><span>Closes</span><strong>{eventDate(conference.registration_closes_at || conference.starts_at, conference.timezone)}</strong></p>
          </div>
        </aside>
        <section className="delegate-registration-card" aria-labelledby="delegate-title">
          <p className="eyebrow">DELEGATE REGISTRATION</p>
          <h1 id="delegate-title">Register for this event</h1>
          {registration ? <div className="delegate-registration-success">
            <div className="alert alert-success" role="status">Application submitted successfully.</div>
            <h2>Your registration reference</h2>
            <p className="delegate-reference">{registration.registration_number}</p>
            <p>Saved fee: <strong>{formatMinorMoney(registration.fee_minor, registration.currency)}</strong>{registration.pricing_snapshot?.phase ? ` (${registration.pricing_snapshot.phase} pricing)` : ""}.</p>
            <p>Your application is awaiting organizer review.</p>
            <Link className="btn btn-primary" href="/my-registrations">View my applications <AppIcon name="arrow-right" /></Link>
          </div> : unavailable ? <div className="alert alert-warning" role="status">{unavailable}</div> : session.loading ? <p role="status">Checking your account...</p> : session.error ? <div className="alert alert-danger" role="alert">{session.error}<button className="btn btn-outline-secondary ms-2" onClick={session.retry}>Retry</button></div> : !session.user ? <div className="delegate-signin">
            <h2>Sign in to register</h2>
            <p>Use your account to continue this registration.</p>
            <Link className="btn btn-primary" href={loginPath}>Sign in to continue</Link>
            <Link className="btn btn-outline-secondary" href={`/register?redirect=${encodeURIComponent(registrationPath)}`}>Create account</Link>
          </div> : <form onSubmit={submit}>
            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            <fieldset disabled={saving}>
              <legend className="visually-hidden">Delegate details</legend>
              <div className="delegate-fields">
                <label>Full name<input className="form-control" value={session.user.name} readOnly autoComplete="name" /></label>
                <label>Email address<input className="form-control" value={session.user.email} readOnly autoComplete="email" /></label>
                <p className="delegate-field-note">Name and email come from your signed-in account and cannot be changed here.</p>
                <label className="delegate-field-wide">Delegate category <span>(required)</span><select className="form-select" required value={form.delegate_category_id} onChange={(event) => setForm({ ...form, delegate_category_id: event.target.value })}>
                  <option value="">Select a category</option>
                  {categories.filter((category) => category.is_active !== false).map((category) => <option key={category.id} value={category.id} disabled={category.available === false}>{category.name} — {formatMinorMoney(category.current_fee_minor, category.currency || conference.currency)} ({category.current_pricing_phase}){category.available === false ? " — Full" : ""}</option>)}
                </select></label>
                {selectedCategory && <div className="delegate-category-price">
                  {selectedCategory.description && <p>{selectedCategory.description}</p>}
                  <RegistrationPricing category={{ ...selectedCategory, currency: selectedCategory.currency || conference.currency }} timezone={conference.timezone} />
                </div>}
                <label>Professional title<input className="form-control" maxLength={120} value={form.professional_title} onChange={(event) => setForm({ ...form, professional_title: event.target.value })} placeholder="e.g. Consultant physician" /></label>
                <label>Specialty<input className="form-control" maxLength={150} value={form.specialty} onChange={(event) => setForm({ ...form, specialty: event.target.value })} placeholder="e.g. Cardiology" /></label>
                <label>Hospital / institution<input className="form-control" maxLength={180} value={form.organization_name} onChange={(event) => setForm({ ...form, organization_name: event.target.value })} /></label>
                <label>Cell / phone number <span>(optional)</span><input className="form-control" type="tel" autoComplete="tel" maxLength={32} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
              </div>
              <div className="delegate-registration-identity"><RegistrationIdentityFields value={form} onChange={setForm} disabled={saving} /></div>
              <label className="delegate-consent"><input type="checkbox" required checked={form.consent_accepted} onChange={(event) => setForm({ ...form, consent_accepted: event.target.checked })} /><span>I confirm my details are accurate and agree to the event registration terms.</span></label>
              <p className="delegate-payment-note">Payment is not collected during submission.</p>
              <button className="btn btn-primary delegate-submit" disabled={saving || !form.country_code || !selectedCategory || selectedCategory.available === false}>{saving ? "Submitting application..." : "Submit registration application"} <AppIcon name="arrow-right" /></button>
            </fieldset>
          </form>}
        </section>
      </div>}
    </main>
    <footer className="delegate-registration-footer container">The Event Stories · Delegate registration and event experiences</footer>
  </div>;
}
