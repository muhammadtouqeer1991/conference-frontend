"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getApiError } from "@/services/auth";
import { getPublicProgram } from "@/services/program";
import { getMyRegistrations } from "@/services/registrations";
import { getManagedSpeakerSchedule } from "@/services/scientific";
import AppIcon from "@/components/AppIcon";
import useEventSession from "@/services/use-event-session";
import { isSpeakerOnly } from "@/services/auth-navigation";

async function getAllMyRegistrations() {
  const records = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await getMyRegistrations(page);
    records.push(...response.data);
    lastPage = response.meta.last_page || 1;
    page += 1;
  } while (page <= lastPage);
  return records;
}

function formatTime(value, timezone) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}

export default function MySchedulePage() {
  const { user } = useEventSession();
  const speakerOnly = isSpeakerOnly(user);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAllMyRegistrations(),
      getManagedSpeakerSchedule().catch(() => []),
    ])
      .then(async ([registrations, managed]) => {
        const approved = registrations.filter((item) => item.status === "approved");
        const unique = [...new Map(approved.map((item) => [item.conference.id, {
          conference: item.conference,
          registration: item,
        }])).values()];
        const results = await Promise.all(unique.map(async ({ conference, registration }) => ({
          conference,
          registration,
          sessions: await getPublicProgram(conference.slug),
        })));
        managed.forEach((event) => {
          if (!results.some((item) => item.conference.id === event.conference.id)) {
            results.push({ conference: event.conference, registration: null, sessions: event.sessions });
          }
        });
        if (active) {
          setEvents(results.sort((a, b) => new Date(a.conference.starts_at) - new Date(b.conference.starts_at)));
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [attempt]);

  return (
    <EventDashboardShell personal>
      <section className="workspace-content personal-tool-content">
        <span className="eyebrow">MOBILE EVENT HUB</span>
        <h1>My schedule</h1>
        <p className="text-secondary">Your published conference sessions, entry pass and day-of-event shortcuts in one mobile workspace.</p>
        <nav className="mobile-event-actions mb-4" aria-label="Mobile event shortcuts">
          {!speakerOnly && <Link className="btn btn-outline-secondary" href="/my-registrations"><AppIcon name="qrcode" /> My pass</Link>}
          {!speakerOnly && <Link className="btn btn-outline-secondary" href="/my-meals"><AppIcon name="utensils" /> Meals</Link>}
          <Link className="btn btn-outline-secondary" href="/notifications"><AppIcon name="bell" /> Alerts</Link>
          {!speakerOnly && <Link className="btn btn-outline-secondary" href="/conferences"><AppIcon name="calendar-days" /> Events</Link>}
        </nav>
        {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" type="button" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Try again</button></div>}
        {loading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading your conference schedule...</p></div>
        ) : events.length === 0 ? (
          <div className="account-panel"><div className="admin-shortcut-icon"><AppIcon name="calendar-days" /></div><div><h2>No assigned events yet</h2><p>Your schedule appears after the event team assigns you to a speaker session or approves an event registration.</p><Link className="btn btn-primary" href="/my-speaker-applications">View speaker sessions</Link></div></div>
        ) : (
          <div className="mobile-schedule-list">
            {events.map(({ conference, registration, sessions }) => (
              <section className="account-panel d-block mobile-schedule-event" key={conference.id}>
                <div className="mobile-schedule-event-heading">
                  <div><span className="role-tag">{registration ? "Approved registration" : "Speaker assignment"}</span><h2>{conference.name}</h2><p>{formatTime(conference.starts_at, conference.timezone || "UTC")}</p></div>
                  <div className="d-flex flex-wrap gap-2">
                    <Link className="btn btn-primary btn-sm" href={`/conferences/${encodeURIComponent(conference.slug)}`}>Event details</Link>
                    {registration?.pass_id && <Link className="btn btn-outline-secondary btn-sm" href={`/passes/${encodeURIComponent(registration.pass_id)}`}>Digital pass</Link>}
                  </div>
                </div>
                {sessions.length === 0 ? <p className="mb-0">{speakerOnly && !registration ? "No session has been assigned to this speaker profile yet." : "The organizer has not published any program sessions for this event yet."}</p> : <ol className="mobile-session-list">
                  {[...sessions].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)).map((session) => (
                    <li key={session.id}>
                      <time dateTime={session.starts_at}>{formatTime(session.starts_at, conference.timezone || "UTC")}</time>
                      <div><span className="mobile-session-type">{session.session_type.replaceAll("_", " ")}</span><h3>{session.title}</h3>{session.description && <p>{session.description}</p>}<p className="mb-0">{session.hall?.name || "Room to be announced"}{session.speakers?.length ? ` · ${session.speakers.map((speaker) => speaker.name).join(", ")}` : ""}</p></div>
                    </li>
                  ))}
                </ol>}
                <div className="mobile-event-footer"><Link href={`/conferences/${encodeURIComponent(conference.slug)}/floor-plan`}>Exhibition floor map</Link><Link href={`/conferences/${encodeURIComponent(conference.slug)}`}>Venue & speaker details</Link><Link href="/my-meals">Meal entitlements</Link><Link href="/notifications">Session and workflow alerts</Link></div>
              </section>
            ))}
          </div>
        )}
      </section>
    </EventDashboardShell>
  );
}
