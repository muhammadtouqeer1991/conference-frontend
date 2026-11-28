"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import EventSiteHeader from "@/components/EventSiteHeader";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import useEventSession from "@/services/use-event-session";
import "@/app/home.css";
import "@/app/conferences/public-events.css";

export default function MyOnsiteRegistrationPage() {
  const session = useEventSession();
  const [events, setEvents] = useState([]);
  const [slug, setSlug] = useState("");
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/onsite-registration/events").then(({ data }) => { if (active) { setEvents(data.data); setSlug(data.data[0]?.slug || ""); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function generate() {
    setBusy(true); setError(""); setTicket(null);
    try {
      const response = await api.post(`/conferences/${encodeURIComponent(slug)}/onsite-registration/code`);
      setTicket(response.data.data);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  const content = <section className="workspace-content personal-tool-content"><h1>My onsite counter code</h1>
      <p><Link href="/my-registrations">My registrations & passes</Link> · <Link href="/register">Create my account</Link></p>
      <p>Sign in to your own account (new attendees must sign up first). At the event desk, generate this one-time code and share it only with the authorized operator while you are present. It verifies your account, not registration consent, payment or gate entry.</p>
      <p>The operator will record your explicit registration consent and reviewed details. Existing applications keep their approval, invoice and saved payment policy. A new code replaces unclaimed earlier codes; it expires after 10 minutes or at event close.</p>
      {error && <p className="alert alert-danger" role="alert">{error}</p>}
      {loading ? <p role="status">Loading live events...</p> : <><label className="d-block mb-3">Live event<select className="form-select" disabled={busy} value={slug} onChange={(event) => { setSlug(event.target.value); setTicket(null); }}>
        {!events.length && <option value="">No live events available</option>}{events.map((event) => <option value={event.slug} key={event.id}>{event.name}</option>)}
      </select></label><button className="btn btn-primary" disabled={busy || !slug} onClick={generate}>Generate one-time counter code</button></>}
      {ticket && <section className="account-panel d-block mt-4"><h2>{ticket.conference_name}</h2><p>Expires {new Date(ticket.expires_at).toLocaleString()}</p>
        <label className="d-block">One-time counter code<textarea readOnly className="form-control" autoComplete="off" value={ticket.code} /></label>
        <p className="small">Keep this private. It is shown only here, not stored in browser local/session storage. Refreshing removes it from this screen; generate another if needed.</p>
      </section>}
    </section>;

  if (session.user) return <EventDashboardShell personal>{content}</EventDashboardShell>;
  return <div className="organization-home public-events"><a className="home-skip-link" href="#onsite-content">Skip to counter code</a><EventSiteHeader /><main id="onsite-content" className="container public-events-content">{content}</main></div>;
}
