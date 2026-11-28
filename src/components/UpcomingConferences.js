"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { getPublicConferences } from "@/services/conferences";
import { getApiError } from "@/services/auth";
import EventDashboardLink from "@/components/EventDashboardLink";

export default function UpcomingConferences() {
  const [conferences, setConferences] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getPublicConferences({ starts_after: new Date().toISOString().slice(0, 10), per_page: 3 })
      .then((result) => { if (active) setConferences(result.data); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  if (isLoading) {
    return <div className="home-events-message" role="status"><span className="spinner-border spinner-border-sm" /><span>Discovering upcoming conferences...</span></div>;
  }
  if (error) {
    return <div className="home-events-message" role="alert"><p>{error}</p><button className="btn btn-outline-secondary" type="button" onClick={() => { setError(""); setIsLoading(true); setAttempt((value) => value + 1); }}>Try again</button></div>;
  }
  if (conferences.length === 0) {
    return (
      <div className="home-events-empty">
        <span className="home-empty-icon"><AppIcon name="calendar-days" /></span>
        <div><h3>Our next gathering is on the horizon.</h3><p>Upcoming conferences will appear here as they are published. In the meantime, join the community and get ready to take part.</p></div>
        <EventDashboardLink className="btn btn-outline-secondary">Plan your event <AppIcon name="arrow-right" className="ms-2" /></EventDashboardLink>
      </div>
    );
  }
  return (
    <div className="row g-4">
      {conferences.map((conference) => {
        const date = new Date(conference.starts_at);
        const dateOptions = { timeZone: conference.timezone };
        return (
          <div className="col-md-4" key={conference.id}>
            <article className="home-conference-card">
              <div className="home-conference-cover" aria-hidden="true"><AppIcon name="heart-pulse" /><span>MEDCONF / SCIENTIFIC EVENTS</span></div>
              <div className="home-conference-body">
                <span className="eyebrow">{conference.category?.name || "MEDICAL CONFERENCE"}</span>
                <h3>{conference.name}</h3>
                <p><AppIcon name="calendar-days" /> <time dateTime={conference.starts_at}>{new Intl.DateTimeFormat("en", { ...dateOptions, dateStyle: "medium" }).format(date)}</time></p>
                {conference.venue && <p><AppIcon name="location-dot" /> {conference.venue.name}{conference.venue.city ? `, ${conference.venue.city}` : ""}</p>}
                <Link className="home-text-link" href={`/conferences/${encodeURIComponent(conference.slug)}`}>Explore this event <AppIcon name="arrow-right" /></Link>
              </div>
            </article>
          </div>
        );
      })}
    </div>
  );
}
