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
        <div><p>Company workspace</p><h1>{teams.length === 1 ? teams[0].name : "Company dashboard"}</h1></div>
        <Link className="btn btn-primary" href="/admin/conferences"><AppIcon name="calendar-days" /> Manage events</Link>
      </div>
      <section className="company-overview-card">
        <div><span className="eyebrow">TODAY&apos;S OVERVIEW</span><h2>{loaded ? totals.events : "—"} active event workspace{totals.events === 1 ? "" : "s"}</h2><p>{loaded ? `${totals.registrations} registrations · ${totals.checkedIn} checked in` : "Loading company activity..."}</p></div>
        <Link href="/admin/conferences" aria-label="Open events"><AppIcon name="arrow-right" /></Link>
      </section>
      <section className="company-workflow-grid" aria-label="Company workflow">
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
      </section>
      {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" onClick={() => { setLoaded(false); setAttempt((value) => value + 1); }}>Retry counts</button></div>}
      <section className="company-stat-grid" aria-label="Company totals">
        {[
          ["Events", totals.events, "calendar-days"],
          ["Registrations", totals.registrations, "user-doctor"],
          ["Active passes", totals.activePasses, "qrcode"],
          ["Checked in", totals.checkedIn, "calendar-check"],
          ["Sponsors", totals.sponsors, "building"],
          ["Exhibitors", totals.exhibitors, "building"],
          ["Meals configured", totals.meals, "utensils"],
          ["Meals redeemed", totals.redeemed, "utensils"],
        ].map(([label, value, icon]) => <article className="super-admin-stat" key={label}><div className="super-admin-stat-top"><h2>{label}</h2><span className="super-admin-stat-icon"><AppIcon name={icon} /></span></div><strong>{loaded ? value : "—"}</strong></article>)}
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
