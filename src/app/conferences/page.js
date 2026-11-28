"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventSiteHeader from "@/components/EventSiteHeader";
import { getApiError } from "@/services/auth";
import { getPublicConferences } from "@/services/conferences";
import "@/app/home.css";
import "./public-events.css";

function formatDate(value) {
  if (!value) return "Date to be announced";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default function PublicConferencesPage() {
  const [conferences, setConferences] = useState([]);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    getPublicConferences({
      per_page: 30,
      ...(submittedSearch ? { search: submittedSearch } : {}),
    })
      .then((response) => {
        if (active) setConferences(response.data);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [submittedSearch]);

  function handleSearch(event) {
    event.preventDefault();
    const nextSearch = search.trim();
    if (nextSearch === submittedSearch) return;
    setIsLoading(true);
    setError("");
    setSubmittedSearch(nextSearch);
  }

  return (
    <div className="organization-home public-events">
      <a className="home-skip-link" href="#public-events-content">Skip to events</a>
      <EventSiteHeader />
      <main className="workspace-content public-events-content container" id="public-events-content">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <span className="eyebrow">BROWSE EVENTS</span>
            <h1>Medical conferences</h1>
            <p className="text-secondary mb-0">Find a medical event and view its dates, fees, and registration details.</p>
          </div>
          <form className="public-events-search d-flex gap-2" onSubmit={handleSearch}>
            <label className="visually-hidden" htmlFor="conference-search">Search conferences</label>
            <input id="conference-search" className="form-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events" />
            <button className="btn btn-primary" type="submit">Search</button>
          </form>
        </div>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading conferences...</p></div>
        ) : conferences.length === 0 ? (
          <div className="account-panel">
            <div className="admin-shortcut-icon"><AppIcon name="calendar-days" /></div>
            <div>
              <h2>No conferences found</h2>
              <p>Try a different search, or check back as new events are published.</p>
            </div>
          </div>
        ) : (
          <div className="row g-3">
            {conferences.map((conference) => (
              <div className="col-md-6 col-xl-4" key={conference.id}>
                <article className="account-panel h-100 d-flex flex-column align-items-start">
                  <span className="role-tag mb-3">{conference.category?.name || "Medical conference"}</span>
                  <p className="event-organizer-label">Organized by <strong>{conference.organization?.name}</strong></p>
                  <h2>{conference.name}</h2>
                  <p className="text-secondary mb-2">
                    <AppIcon name="calendar-days" className="me-2" />
                    {formatDate(conference.starts_at)}
                  </p>
                  {conference.venue && (
                    <p className="text-secondary">{conference.venue.name} · {conference.venue.city}</p>
                  )}
                  <Link className="btn btn-outline-secondary mt-auto" href={`/conferences/${encodeURIComponent(conference.slug)}`}>
                    View event <AppIcon name="arrow-right" className="ms-2" />
                  </Link>
                </article>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
