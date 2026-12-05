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
  const companyAdmin = teams.some((team) => team.role === "conference-organizer");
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
  const actions = [
    { title: "Submit client request", description: "Tell the platform team the event scope, venue, catering, program, dates and budget before quotation.", href: "/client-requirement", icon: "calendar-check", permission: "conferences.manage" },
    { title: "Requests & quotes", description: "Review quotations, request changes or accept the approved plan before private event setup.", href: "/event-requests", icon: "calendar-days", permission: "conferences.manage" },
    { title: "Approved events", description: "Complete and manage private drafts created from accepted client quotations; direct creation is disabled.", href: "/admin/conferences", icon: "calendar-days", permission: "conferences.manage" },
    { title: "Event categories", description: "Create event classification options separately from venue and hall setup.", href: "/admin/setup?section=categories", icon: "calendar-check", permission: "conferences.manage" },
    { title: "Venues & halls", description: "Create company venues, halls, seats and conference setup resources.", href: "/admin/setup", icon: "building", permission: "conferences.manage" },
    { title: "Registrations", description: "Review attendee applications, approvals, invoices and passes.", href: "/admin/registrations", icon: "user-doctor", permission: "registrations.view" },
    { title: "Program", description: "Manage published sessions, speakers, halls and timings.", href: "/admin/program", icon: "calendar-check", permission: "conferences.manage" },
    { title: "Gate & passes", description: "Configure entry gates, scan QR entry and manage issued badges.", href: "/admin/attendance", icon: "qrcode", permission: "attendance.scan" },
    { title: "Payments & history", description: "Verify payments/refunds and review each attendee's transaction history.", href: "/admin/finance", icon: "chart-line", permission: "payments.view" },
    { title: "Sponsors & exhibitors", description: "Manage sponsor packages, stalls, floor maps and booking decisions.", href: "/admin/sponsors", icon: "building", permission: "sponsors.manage" },
    { title: "Hotels", description: "Create hotel room inventory and review delegate reservations.", href: "/admin/hotels", icon: "building", permission: "hotels.manage" },
    { title: "Meals & catering", description: "Configure day-wise lunch, hi-tea and QR meal entitlements.", href: "/admin/catering", icon: "utensils", permission: "catering.view" },
    { title: "Research & speakers", description: "Review abstracts, speaker applications, assignments and private presentations.", href: "/admin/research", icon: "heart-pulse", permission: "research.review" },
    { title: "Staff duties", description: "Assign gates/sessions and record staff attendance.", href: "/admin/staff", icon: "user-doctor", permission: "staff.manage" },
    { title: "Certificates", description: "Configure templates and issue delegate, faculty, speaker or sponsor certificates.", href: "/admin/certificates", icon: "shield-halved", permission: "certificates.manage" },
    { title: "Group registrations", description: "Review institutional invitations and their attendee applications.", href: "/admin/registration-groups", icon: "user-doctor", permission: "registrations.view" },
    { title: "Communications", description: "Send approved in-app updates and emergency event alerts.", href: "/admin/communications", icon: "bell", permission: "communications.manage" },
    { title: "Reports", description: "Review attendance, participation and operational totals for your events.", href: "/admin/reports", icon: "chart-line", permission: "reports.view" },
  ].filter((action) => companyAdmin || user.permissions?.includes(action.permission) || teams.some((team) => team.permissions?.includes(action.permission)));

  return <div className="super-admin-layout">
    <AdminWorkspaceSidebar section="overview" />
    <div className="super-admin-main">
      <div className="super-admin-page-heading">
        <div><p className="super-admin-breadcrumb">COMPANY WORKSPACE <span>/</span> Dashboard</p><h1>Company admin dashboard</h1><p>Welcome, {user.name}. You can manage only the event teams assigned to your account.</p></div>
      </div>
      <section className="account-panel d-block company-workspace-summary">
        <div className="company-hero-copy"><span className="eyebrow">YOUR COMPANY WORKSPACE</span><h2>{teams.length === 1 ? teams[0].name : `${teams.length} assigned event teams`}</h2><p>Manage events, registrations, payments, programs, attendance and post-event reporting from one company-scoped workspace.</p></div>
        <Link className="btn btn-primary" href="/admin/conferences">Create or manage event <AppIcon name="arrow-right" /></Link>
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
        ].map(([label, value, icon]) => <article className="super-admin-stat" key={label}><div className="super-admin-stat-top"><h2>{label}</h2><span className="super-admin-stat-icon"><AppIcon name={icon} /></span></div><strong>{loaded ? value : "—"}</strong><p>Across assigned event teams</p></article>)}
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
      <div className="company-section-title"><span className="eyebrow">QUICK ACCESS</span><h2>Operations by workflow</h2><p>Open the most common tools for this company. Every tool remains permission-checked and event-team scoped.</p></div>
      <div className="company-admin-actions">
        {actions.map((action) => <Link className="account-panel company-admin-action" href={action.href} key={action.href}>
          <span className="admin-shortcut-icon"><AppIcon name={action.icon} /></span><span><h2>{action.title}</h2><p>{action.description}</p></span><AppIcon name="arrow-right" />
        </Link>)}
      </div>
    </div>
  </div>;
}
