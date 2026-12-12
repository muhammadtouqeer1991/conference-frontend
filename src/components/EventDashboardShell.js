"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import useEventSession from "@/services/use-event-session";
import { EventSiteBrand } from "@/components/EventSiteHeader";
import EventAccountMenu from "@/components/EventAccountMenu";
import AppIcon from "@/components/AppIcon";
import { canReviewClientRequests, hasStaffDuties } from "@/services/workspace";
import { isSpeakerOnly } from "@/services/auth-navigation";
import "@/app/home.css";
import "@/app/client-planning.css";
import "@/app/admin/workspace.css";

export default function EventDashboardShell({ children, disabled = false, onLogout, superAdmin = false, onDashboardNavigate, contentAsDiv = false, personal = false, footerText, preserveSearch = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useEventSession();
  const Content = contentAsDiv ? "div" : "main";
  const speakerOnly = isSpeakerOnly(session.user);
  useEffect(() => {
    if (!session.loading && !session.error && !session.user) {
      const destination = preserveSearch ? `${pathname}${window.location.search}` : pathname;
      router.replace(`/login?redirect=${encodeURIComponent(destination)}`);
    }
  }, [router, pathname, preserveSearch, session.loading, session.error, session.user]);

  return <div className={`organization-home requirement-dashboard super-admin-workspace${superAdmin ? "" : " client-workspace"}`}>
    <a className="home-skip-link" href="#requirement-content">Skip to dashboard content</a>
    <header className="home-header"><div className="container requirement-dashboard-header">
      <EventSiteBrand disabled={disabled} onNavigate={onDashboardNavigate} />
      {session.user && <EventAccountMenu user={session.user} disabled={disabled} onLogout={onLogout} onNavigate={onDashboardNavigate} />}
    </div></header>
    <Content className="container requirement-dashboard-content" id="requirement-content">
      {session.error && <div className="alert alert-danger" role="alert">{session.error}<button className="btn btn-outline-secondary ms-2" onClick={session.retry}>Try again</button></div>}
      {session.user ? superAdmin ? children : <div className="super-admin-layout">
        <aside className="super-admin-sidebar" aria-label="My workspace navigation">
          <div className="super-admin-sidebar-title"><span className="super-admin-shield"><AppIcon name="calendar-check" /></span><div><strong>My workspace</strong><small>The Event Stories</small></div></div>
          <span className="super-admin-nav-label">WORKSPACE</span>
          <nav className="account-workspace-nav" aria-label="Workspace sections">
            <Link href="/admin" aria-current={pathname === "/admin" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => {
              if (disabled) event.preventDefault();
              else if (pathname !== "/admin") onDashboardNavigate?.(event);
            }}><AppIcon name="chart-line" /><span>Dashboard</span></Link>
            {speakerOnly ? <>
            <Link href="/my-speaker-applications" aria-current={pathname === "/my-speaker-applications" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="heart-pulse" /><span>My speaker applications</span></Link>
            <Link href="/my-faculty" aria-current={pathname === "/my-faculty" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="calendar-check" /><span>Faculty declarations & duties</span></Link>
            <Link href="/my-schedule" aria-current={pathname === "/my-schedule" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="calendar-days" /><span>My assigned sessions</span></Link>
            <Link href="/notifications" aria-current={pathname === "/notifications" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="bell" /><span>Alerts</span></Link>
            </> : <>
            <section className="account-nav-group" aria-labelledby="account-attending-heading">
            <h2 id="account-attending-heading">My event journey</h2>
            <Link href="/conferences" aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="calendar-days" /><span>Find an event</span></Link>
            <Link href="/my-registrations" aria-current={pathname === "/my-registrations" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => {
              if (disabled) event.preventDefault();
              else if (pathname === "/client-requirement") onDashboardNavigate?.(event);
            }}><AppIcon name="qrcode" /><span>Registration & pass</span></Link>
            <Link href="/my-schedule" aria-current={pathname === "/my-schedule" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="calendar-days" /><span>My schedule</span></Link>
            <Link href="/my-meals" aria-current={pathname === "/my-meals" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="utensils" /><span>Meals & hi-tea</span></Link>
            <Link href="/notifications" aria-current={pathname === "/notifications" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="bell" /><span>Alerts</span></Link>
            <Link href="/my-certificates" aria-current={pathname === "/my-certificates" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => {
              if (disabled) event.preventDefault();
              else if (pathname === "/client-requirement") onDashboardNavigate?.(event);
            }}><AppIcon name="shield-halved" /><span>My certificate</span></Link>
            <Link href="/activity-log" aria-current={pathname === "/activity-log" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="circle-info" /><span>My activity log</span></Link>
            </section>
            <section className="account-nav-group" aria-labelledby="account-group-heading">
            <h2 id="account-group-heading">Group attendance</h2>
            <Link href="/my-registration-groups" aria-current={pathname === "/my-registration-groups" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => {
              if (disabled) event.preventDefault();
              else if (pathname === "/client-requirement") onDashboardNavigate?.(event);
            }}><AppIcon name="user-doctor" /><span>Group registration</span></Link>
            </section>
            </>}
            {!speakerOnly && <section className="account-nav-group" aria-labelledby="account-speaker-heading">
            <h2 id="account-speaker-heading">Speaker access</h2>
            <Link href="/my-speaker-applications" aria-current={pathname === "/my-speaker-applications" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="heart-pulse" /><span>My speaker applications</span></Link>
            </section>}
            {canReviewClientRequests(session.user) && <Link className="account-management-link" href="/admin/requests" aria-disabled={disabled} onClick={(event) => {
              if (disabled) event.preventDefault();
              else if (pathname === "/client-requirement") onDashboardNavigate?.(event);
            }}><AppIcon name="calendar-check" /><span>Review client requirements</span></Link>}
            {hasStaffDuties(session.user) && <section className="account-nav-group" aria-labelledby="account-duties-heading">
            <h2 id="account-duties-heading">Event duties</h2>
            <Link href="/my-staff-assignments" aria-current={pathname === "/my-staff-assignments" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => {
              if (disabled) event.preventDefault();
              else if (pathname === "/client-requirement") onDashboardNavigate?.(event);
            }}><AppIcon name="calendar-check" /><span>My event duties</span></Link>
            </section>}
          </nav>
          <div className="super-admin-sidebar-note"><AppIcon name="lock" /><p>Registration, payment and attendance remain separate verified steps.</p></div>
          <div className="super-admin-sidebar-user"><span>{session.user.name.slice(0, 1).toUpperCase()}</span><div><strong>{session.user.name}</strong><small>My account</small></div></div>
        </aside>
        <div className="super-admin-main">{children}</div>
      </div> : !session.error && <span className="event-session-placeholder" aria-label="Opening your account" role="status" />}
    </Content>
    <footer className="requirement-dashboard-footer container">The Event Stories &middot; {footerText || (personal ? "Your applications are shared only with the authorized organizing team." : "Your requirements stay private to you and the authorized organizing team.")}</footer>
  </div>;
}
