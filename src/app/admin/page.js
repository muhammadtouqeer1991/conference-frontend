"use client";

import Link from "next/link";
import { Suspense } from "react";
import useEventSession from "@/services/use-event-session";
import EventDashboardShell from "@/components/EventDashboardShell";
import SuperAdminDashboard from "@/components/SuperAdminDashboard";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import ManageClientRequests from "@/components/ManageClientRequests";
import AppIcon from "@/components/AppIcon";
import AttendeeDashboard from "@/components/AttendeeDashboard";
import CompanyAdminDashboard from "@/components/CompanyAdminDashboard";
import { canReviewClientRequests, hasStaffDuties } from "@/services/workspace";
import { isSpeakerOnly } from "@/services/auth-navigation";

export default function DashboardPage() {
  const { user } = useEventSession();
  if (user && isSpeakerOnly(user)) {
    return <EventDashboardShell personal footerText="Speaker tools are limited to your applications, assigned sessions and faculty duties.">
      <div className="attendee-dashboard">
        <div className="attendee-dashboard-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Speaker dashboard</p><h1>Welcome, {user.name}</h1><p>Manage your speaker applications and assigned event sessions.</p></div></div>
        <section className="attendee-status-cards" aria-label="Speaker tools">
          <article><span><AppIcon name="heart-pulse" /></span><div><small>Speaker</small><strong>My applications</strong><p>View approval status and session assignments.</p></div></article>
          <article><span><AppIcon name="calendar-days" /></span><div><small>Program</small><strong>Assigned sessions</strong><p>View assigned dates, halls and presentations.</p></div></article>
          <article><span><AppIcon name="calendar-check" /></span><div><small>Faculty</small><strong>Declarations & duties</strong><p>Submit declarations and respond to duties.</p></div></article>
        </section>
        <section className="account-panel d-block"><h2>Speaker workspace</h2><div className="d-flex flex-wrap gap-2"><Link className="btn btn-primary" href="/my-speaker-applications">My speaker applications</Link><Link className="btn btn-outline-secondary" href="/my-schedule">Assigned sessions</Link><Link className="btn btn-outline-secondary" href="/my-faculty">Faculty declarations & duties</Link></div></section>
      </div>
    </EventDashboardShell>;
  }
  if (user && !user.roles?.includes("super-admin") && canReviewClientRequests(user)) {
    return <EventDashboardShell superAdmin contentAsDiv><div className="super-admin-layout"><AdminWorkspaceSidebar section="overview" /><div className="super-admin-main event-management-workspace admin-tool-content"><ManageClientRequests /></div></div></EventDashboardShell>;
  }
  if (user && !user.roles?.includes("super-admin") && hasStaffDuties(user)) {
    return <EventDashboardShell personal footerText="Only authorized event staff may record entry.">
      <div className="super-admin-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Dashboard</p><h1>My event duties</h1><p>Welcome, {user.name}. Open your assigned event and location.</p></div></div>
      <section className="account-panel d-block"><h2>Assigned duties</h2><p>View your active assignments and open your assigned gate for check-in.</p><Link className="btn btn-primary" href="/my-staff-assignments">View my event duties <AppIcon name="arrow-right" /></Link></section>
    </EventDashboardShell>;
  }
  if (user && user.organizations?.some((organization) => organization.role === "conference-organizer")) {
    return <EventDashboardShell superAdmin footerText="Company workspace access is limited to assigned event teams."><CompanyAdminDashboard user={user} /></EventDashboardShell>;
  }
  return <EventDashboardShell superAdmin={user?.roles?.includes("super-admin")} personal={!user?.roles?.includes("super-admin")}>
    {user?.roles?.includes("super-admin") ? <Suspense fallback={<div className="super-admin-loading" role="status">Loading dashboard...</div>}><SuperAdminDashboard /></Suspense> : <>
      {user && <AttendeeDashboard user={user} />}
    </>}
  </EventDashboardShell>;
}
