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

export default function DashboardPage() {
  const { user } = useEventSession();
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
