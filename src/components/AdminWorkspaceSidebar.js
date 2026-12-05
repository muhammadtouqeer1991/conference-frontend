"use client";

import Link from "next/link";
import AppIcon from "@/components/AppIcon";
import useEventSession from "@/services/use-event-session";
import { usePathname } from "next/navigation";
import { canReviewClientRequests } from "@/services/workspace";

const sections = [
  { id: "overview", title: "Dashboard", icon: "chart-line" },
  { id: "requirements", title: "Client requirements", icon: "calendar-check" },
];

const companyGroups = [
  { title: "Event setup", links: [
    { href: "/client-requirement", title: "Submit client request", icon: "calendar-check", permissions: ["conferences.manage"] },
    { href: "/event-requests", title: "Requests & quotes", icon: "calendar-days", permissions: ["conferences.manage"] },
    { href: "/admin/conferences", title: "Events", icon: "calendar-days", permissions: ["conferences.manage"] },
    { href: "/admin/setup?section=categories", title: "Event categories", icon: "calendar-check", permissions: ["conferences.manage"] },
    { href: "/admin/setup", title: "Venues & halls", icon: "building", permissions: ["conferences.manage"] },
    { href: "/admin/program", title: "Program", icon: "calendar-check", permissions: ["conferences.manage"] },
  ]},
  { title: "Attendees & access", links: [
    { href: "/admin/registrations", title: "Registrations", icon: "user-doctor", permissions: ["registrations.view"] },
    { href: "/admin/finance", title: "Payments", icon: "chart-line", permissions: ["payments.view"] },
    { href: "/admin/attendance", title: "Gate check-in", icon: "qrcode", permissions: ["attendance.scan"] },
    { href: "/admin/gates", title: "Entry gates", icon: "qrcode", permissions: ["staff.manage"] },
    { href: "/admin/passes", title: "Passes & badges", icon: "qrcode", permissions: ["registrations.view"] },
    { href: "/admin/registration-groups", title: "Group registrations", icon: "user-doctor", permissions: ["registrations.view"] },
  ]},
  { title: "Scientific program", links: [
    { href: "/admin/research", title: "Research review", icon: "heart-pulse", permissions: ["research.review"] },
    { href: "/admin/speaker-applications", title: "Speaker applications", icon: "heart-pulse", permissions: ["conferences.manage"] },
    { href: "/admin/tracks", title: "Tracks & topics", icon: "calendar-days", permissions: ["conferences.manage"] },
    { href: "/admin/certificate-templates", title: "Certificate setup", icon: "shield-halved", permissions: ["certificates.manage"] },
    { href: "/admin/publications", title: "Books & proceedings", icon: "heart-pulse", permissions: ["research.review"] },
  ]},
  { title: "Partners & services", links: [
    { href: "/admin/sponsors", title: "Sponsors", icon: "building", permissions: ["sponsors.manage"] },
    { href: "/admin/stalls", title: "Exhibitors", icon: "building", permissions: ["stalls.manage"] },
    { href: "/admin/floor-plans", title: "Exhibition maps", icon: "building", permissions: ["stalls.manage"] },
    { href: "/admin/hotels", title: "Hotels", icon: "building", permissions: ["hotels.manage"] },
    { href: "/admin/catering", title: "Meals", icon: "utensils", permissions: ["catering.view"] },
  ]},
  { title: "Team & reports", links: [
    { href: "/admin/staff", title: "Staff", icon: "user-doctor", permissions: ["staff.manage"] },
    { href: "/admin/staff-attendance", title: "Staff attendance", icon: "user-doctor", permissions: ["staff.manage"] },
    { href: "/admin/certificates", title: "Certificates", icon: "shield-halved", permissions: ["certificates.manage"] },
    { href: "/admin/role-certificates", title: "Role certificates", icon: "shield-halved", permissions: ["certificates.manage"] },
    { href: "/admin/reports", title: "Reports", icon: "chart-line", permissions: ["reports.view"] },
    { href: "/admin/communications", title: "Communications", icon: "bell", permissions: ["communications.manage"] },
  ]},
];

export default function AdminWorkspaceSidebar({ section, onSectionChange, requirementCount, disabled = false }) {
  const { user } = useEventSession();
  const pathname = usePathname();
  const superAdmin = user?.roles?.includes("super-admin");
  const companyAdmin = Boolean(user?.organizations?.some((organization) => organization.role === "conference-organizer"));
  const teamPermissions = user?.organizations?.flatMap((organization) => organization.permissions || []) || [];
  const has = (permissions) => companyAdmin
    || permissions.some((permission) => user?.permissions?.includes(permission) || teamPermissions.includes(permission));
  return <aside className="super-admin-sidebar" aria-label="Event management navigation">
    <div className="super-admin-sidebar-title"><span className="super-admin-shield"><AppIcon name="shield-halved" /></span><div><strong>Admin workspace</strong><small>The Event Stories</small></div></div>
    <span className="super-admin-nav-label">WORKSPACE</span>
    <nav>
      {sections.filter((item) => superAdmin || item.id === "overview").map((item) => <Link key={item.id} href={item.id === "overview" ? "/admin" : `/admin?section=${item.id}`} aria-current={section === item.id ? "page" : undefined} aria-disabled={disabled} onClick={(event) => {
        if (disabled) event.preventDefault();
        else if (onSectionChange) { event.preventDefault(); onSectionChange(item.id); }
      }}><AppIcon name={item.icon} /><span>{item.title}</span>{item.id === "requirements" && requirementCount !== undefined && <small>{requirementCount}</small>}</Link>)}
      {superAdmin && <Link href="/admin/organizations" aria-current={section === "organizations" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="building" /><span>Companies & event teams</span></Link>}
      {superAdmin && <Link href="/admin/access" aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="shield-halved" /><span>Users & roles</span></Link>}
      {superAdmin && <Link href="/admin/settings" aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="lock" /><span>Platform settings</span></Link>}
      {(superAdmin || has(["reports.view"])) && <Link href="/activity-log" aria-current={section === "activity-log" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="circle-info" /><span>Activity log</span></Link>}
      {!superAdmin && companyGroups.map((group) => {
        const links = group.links.filter((item) => has(item.permissions));
        return <section className="admin-nav-group" key={group.title}>
          <h2>{group.title}</h2>
          {links.length ? links.map((item) => <Link key={item.href} href={item.href} aria-current={item.href === pathname ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name={item.icon} /><span>{item.title}</span></Link>) : <p className="admin-nav-group-empty">No granted tools</p>}
        </section>;
      })}
      {!superAdmin && canReviewClientRequests(user) && <Link href="/admin/requests" aria-current={section === "requests" ? "page" : undefined} aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); }}><AppIcon name="calendar-check" /><span>Client requirements</span></Link>}
    </nav>
    <div className="super-admin-sidebar-note"><AppIcon name="lock" /><p>{section === "finance" ? "Payment details are private to authorized accounts." : <>Private client briefs.<br />Only authorized accounts have access.</>}</p></div>
    <div className="super-admin-sidebar-user"><span>{user?.name.slice(0, 1).toUpperCase()}</span><div><strong>{user?.name}</strong><small>{superAdmin ? "Super Admin" : "Event management"}</small></div></div>
  </aside>;
}
