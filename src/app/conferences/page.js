"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventSiteHeader from "@/components/EventSiteHeader";
import { getApiError } from "@/services/auth";
import { getPublicConferences, getTenantContext } from "@/services/conferences";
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
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [tenant, setTenant] = useState(null);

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

  useEffect(() => {
    let active = true;
    getTenantContext().then((result) => { if (active) setTenant(result); }).catch(() => {});
    return () => { active = false; };
  }, []);

  function handleSearch(event) {
    event.preventDefault();
    const nextSearch = search.trim();
    if (nextSearch === submittedSearch) return;
    setIsLoading(true);
    setError("");
    setSubmittedSearch(nextSearch);
  }

  const categories = [...new Set(conferences.map((conference) => conference.category?.name).filter(Boolean))];
  const visibleConferences = categoryFilter === "all"
    ? conferences
    : conferences.filter((conference) => conference.category?.name === categoryFilter);

  function eventStatus(conference) {
    return conference.status === "published"
      ? { label: "Open", className: "live" }
      : { label: "Upcoming", className: "upcoming" };
  }

  return (
    <div className="organization-home public-events">
      <a className="home-skip-link" href="#public-events-content">Skip to events</a>
      <EventSiteHeader />
      <main className="workspace-content public-events-content container" id="public-events-content">
        <header className="public-conferences-heading">
          <div><span className="eyebrow">{tenant ? tenant.name : "Upcoming medical events"}</span><h1>{tenant ? `${tenant.name} events` : "Discover conferences"}</h1></div>
          <form className="public-events-search" onSubmit={handleSearch}>
            <label className="visually-hidden" htmlFor="conference-search">Search conferences</label>
            <AppIcon name="calendar-days" />
            <input id="conference-search" className="form-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event or organizer" />
            <button className="btn btn-primary" type="submit">Search</button>
          </form>
        </header>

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
          <>
            {categories.length > 1 && <div className="public-conference-category-filter"><button type="button" className={categoryFilter === "all" ? "active" : ""} onClick={() => setCategoryFilter("all")}>All events</button>{categories.map((category) => <button type="button" key={category} className={categoryFilter === category ? "active" : ""} onClick={() => setCategoryFilter(category)}>{category}</button>)}</div>}
            {visibleConferences.length === 0 ? <div className="public-conferences-empty"><AppIcon name="calendar-days" /><h2>No matching events</h2><p>Choose another category or clear the search.</p></div> : <div className="public-conference-card-grid">{visibleConferences.map((conference) => {
              const status = eventStatus(conference);
              return <article className="public-conference-card" key={conference.id}>
                <div className="public-conference-card-top"><span className={`public-conference-status ${status.className}`}>{status.label}</span><span className="public-conference-category">{conference.category?.name || "Medical conference"}</span></div>
                <div className="public-conference-card-body"><p className="event-organizer-label">Organized by <strong>{conference.organization?.name}</strong></p><h2>{conference.name}</h2><div className="public-conference-card-meta"><span><AppIcon name="calendar-days" /><strong>{formatDate(conference.starts_at)}</strong></span>{conference.venue && <span><AppIcon name="location-dot" /><strong>{conference.venue.name}{conference.venue.city ? `, ${conference.venue.city}` : ""}</strong></span>}</div></div>
                <div className="public-conference-card-actions"><Link className="btn btn-primary" href={`/conferences/${encodeURIComponent(conference.slug)}`}>View event <AppIcon name="arrow-right" /></Link><Link className="public-conference-register-link" href={`/conferences/${encodeURIComponent(conference.slug)}/register`}>Register</Link></div>
              </article>;
            })}</div>}
          </>
        )}
      </main>
    </div>
  );
}
