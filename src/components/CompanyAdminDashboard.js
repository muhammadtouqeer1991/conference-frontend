"use client";

import Link from "next/link";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import AppIcon from "@/components/AppIcon";
import { useEffect, useMemo, useState } from "react";
import { getOrganizationOverview } from "@/services/conferences";
import { getApiError } from "@/services/auth";

function totalOf(rows, key) {
  return rows.reduce((total, row) => total + Number(key.split(".").reduce((value, part) => value?.[part], row) || 0), 0);
}

function MiniBars({ values, label }) {
  const maximum = Math.max(...values.map((item) => item.value), 1);
  return <div className="company-mini-chart" role="img" aria-label={label}>
    {values.map((item) => <div className="company-mini-bar" key={item.label}><span>{item.label}</span><div><i style={{ width: `${Math.max(item.value ? 8 : 0, item.value / maximum * 100)}%` }} /></div><strong>{item.value}</strong></div>)}
  </div>;
}

export default function CompanyAdminDashboard({ user }) {
  const teams = useMemo(() => user.organizations || [], [user.organizations]);
  const [overview, setOverview] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all(teams.map((team) => getOrganizationOverview(team.id)))
      .then((rows) => { if (active) { setOverview(rows); setError(""); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [teams, attempt]);

  const totals = {
    events: totalOf(overview, "events.total"),
    registrations: totalOf(overview, "registrations.total"),
    activePasses: totalOf(overview, "passes.active"),
    checkedIn: totalOf(overview, "attendance.checked_in"),
    sponsors: totalOf(overview, "partners.sponsors"),
    exhibitors: totalOf(overview, "partners.exhibitors"),
    meals: totalOf(overview, "meals.configured"),
    redeemed: totalOf(overview, "meals.redeemed"),
  };
  return <div className="super-admin-layout">
    <AdminWorkspaceSidebar section="overview" />
    <div className="super-admin-main">
      <div className="company-dashboard-heading">
        <div><p>Company workspace</p><h1>{teams.length === 1 ? teams[0].name : "Good to see you"}</h1><small>{teams.length === 1 ? "Event operations overview" : `${teams.length} event teams under this account`}</small></div>
        <div className="company-dashboard-heading-actions"><Link className="btn btn-outline-secondary" href="/admin/reports"><AppIcon name="chart-line" /> View reports</Link><Link className="btn btn-primary" href="/admin/conferences"><AppIcon name="calendar-days" /> Manage events</Link></div>
      </div>
      <section className="company-overview-card">
        <div className="company-overview-icon"><AppIcon name="calendar-check" /></div>
        <div className="company-overview-copy"><span className="eyebrow">TODAY&apos;S OVERVIEW</span><h2>{loaded ? `${totals.events} Active workspace${totals.events === 1 ? "" : "s"}` : "Loading workspaces..."}</h2><p>{loaded ? `${totals.registrations} registrations · ${totals.checkedIn} delegates checked in` : "Loading company activity..."}</p></div>
        <div className="company-overview-progress"><span><i style={{ width: `${totals.registrations ? Math.min(100, (totals.checkedIn / totals.registrations) * 100) : 0}%` }} /></span><small>{totals.registrations ? `${Math.round((totals.checkedIn / totals.registrations) * 100)}% check-in rate` : "Check-in rate pending"}</small></div>
        <Link href="/admin/conferences" aria-label="Open events"><AppIcon name="arrow-right" /></Link>
      </section>
      <section className="company-workflow-section" aria-label="Company workflow">
        <div className="company-section-heading"><div><span>Event workflow</span><h2>What to do next</h2></div><span>5 steps</span></div>
        <div className="company-workflow-grid">
        <Link className="company-workflow-card" href="/admin/conferences">
          <span>1</span><div><strong>Set up event</strong><small>Dates, venue, registration and schedule</small></div>
        </Link>
        <Link className="company-workflow-card" href="/admin/registrations">
          <span>2</span><div><strong>Manage attendees</strong><small>Review applications, passes and gate entry</small></div>
        </Link>
        <Link className="company-workflow-card" href="/admin/speaker-applications">
          <span>3</span><div><strong>Scientific program</strong><small>Speakers, research, sessions and topics</small></div>
        </Link>
        <Link className="company-workflow-card" href="/admin/sponsors">
          <span>4</span><div><strong>Plan operations</strong><small>Sponsors, hotels, meals and exhibitors</small></div>
        </Link>
        <Link className="company-workflow-card" href="/admin/reports">
          <span>5</span><div><strong>Review results</strong><small>Staff, certificates and event reports</small></div>
        </Link>
        </div>
      </section>
      {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" onClick={() => { setLoaded(false); setAttempt((value) => value + 1); }}>Retry counts</button></div>}
      <section className="company-totals-section" aria-label="Company totals">
        <div className="company-section-heading"><div><span>Live totals</span><h2>Event activity</h2></div><span>{loaded ? "Updated" : "Loading"}</span></div>
        <div className="company-stat-grid">
        {[
          ["Events", totals.events, "calendar-days"],
          ["Registrations", totals.registrations, "user-doctor"],
          ["Active passes", totals.activePasses, "qrcode"],
          ["Checked in", totals.checkedIn, "calendar-check"],
          ["Sponsors", totals.sponsors, "building"],
          ["Exhibitors", totals.exhibitors, "building"],
          ["Meals configured", totals.meals, "utensils"],
          ["Meals redeemed", totals.redeemed, "utensils"],
        ].map(([label, value, icon]) => <article className="super-admin-stat company-stat-card" key={label}><div className="super-admin-stat-top"><h2>{label}</h2><span className="super-admin-stat-icon"><AppIcon name={icon} /></span></div><strong>{loaded ? value : "—"}</strong><p>{label === "Events" ? "Conference workspaces" : label === "Registrations" ? "All delegate applications" : label === "Active passes" ? "Ready for event entry" : label === "Checked in" ? "Delegates at the venue" : label === "Sponsors" ? "Approved partner packages" : label === "Exhibitors" ? "Active booth bookings" : label === "Meals configured" ? "Day-wise serving windows" : "One-time meal redemptions"}</p></article>)}
        </div>
      </section>
      {loaded && <section className="row g-4 mb-4 company-chart-row">
        <div className="col-lg-6"><article className="account-panel d-block"><h2>Company registrations</h2><MiniBars label="Registration and attendance totals" values={[
          { label: "Total applications", value: totals.registrations },
          { label: "Active passes", value: totals.activePasses },
          { label: "Checked in", value: totals.checkedIn },
        ]} /></article></div>
        <div className="col-lg-6"><article className="account-panel d-block"><h2>Event operations</h2><MiniBars label="Sponsor, exhibitor and meal totals" values={[
          { label: "Sponsors", value: totals.sponsors },
          { label: "Exhibitors", value: totals.exhibitors },
          { label: "Meals configured", value: totals.meals },
          { label: "Meals redeemed", value: totals.redeemed },
        ]} /></article></div>
      </section>}
    </div>
  </div>;
}
