export const roleProfiles = {
  "super-admin": { title: "Admin dashboard", label: "Super Admin", icon: "shield-halved", description: "Set up event teams, manage events, and follow registrations and bookings.", action: "/admin/organizations", actionLabel: "Manage event teams" },
  "conference-organizer": { title: "Event organizer dashboard", label: "Conference Organizer", icon: "calendar-days", description: "Create events, approve registrations, and organize your team.", action: "/admin/conferences", actionLabel: "Manage events" },
  "doctor-delegate": { title: "My event dashboard", label: "Doctor / Delegate", icon: "user-doctor", description: "Find an event, check your registration, and print your entry pass or certificate.", action: "/conferences", actionLabel: "Find an event" },
  speaker: { title: "Speaker dashboard", label: "Speaker", icon: "heart-pulse", description: "View event schedules and track your research submissions. Speaker scheduling is managed by the event team.", action: "/my-research", actionLabel: "My research" },
  "sponsor-exhibitor": { title: "Sponsor dashboard", label: "Sponsor / Exhibitor", icon: "building", description: "Find sponsorship packages and exhibition booths, then track your requests.", action: "/my-sponsor-bookings", actionLabel: "My sponsorship requests" },
  "staff-volunteer": { title: "Staff dashboard", label: "Staff / Volunteer", icon: "qrcode", description: "Check your assigned duties and open your gate to scan entry passes.", action: "/my-staff-assignments", actionLabel: "My event duties" },
};

const managementLinks = [
  { href: "/admin/floor-plans", title: "Exhibition floor maps", text: "Map physical booths and approve tier-priority allocation", icon: "building", permissions: ["stalls.manage"] },
  { href: "/admin/access-areas", title: "Area access & occupancy", text: "Configure area entitlements and scan assigned entry or exit", icon: "qrcode", permissions: ["areas.view"] },
  { href: "/admin/onsite-registration", title: "Onsite registration counter", text: "Verify attendee codes, record consent and process desk registrations", icon: "user-doctor", permissions: ["onsite.view"] },
  { href: "/admin/catering", title: "Meals & QR redemption", text: "Configure category meals, scan once and track consumption", icon: "qrcode", permissions: ["catering.view"] },
  { href: "/admin/organizations", title: "Event teams", text: "Create an organizing team for your events", icon: "building", permissions: ["organizations.manage"] },
  { href: "/admin/conferences", title: "Manage events", text: "Set event dates, venues, and registration fees", icon: "calendar-days", permissions: ["conferences.manage"] },
  { href: "/admin/registrations", title: "Approve registrations", text: "Check applications, decisions, and invoices", icon: "user-doctor", permissions: ["registrations.view"] },
  { href: "/admin/reports", title: "Event reports", text: "See registration, entry, and booking totals", icon: "chart-line", permissions: ["reports.view", "payments.view"] },
  { href: "/admin/research", title: "Review research", text: "Assign reviewers and accept or reject research", icon: "heart-pulse", permissions: ["research.review"] },
  { href: "/admin/publications", title: "Books & proceedings", text: "Preview and release consented abstract and program books", icon: "heart-pulse", permissions: ["conferences.manage", "research.review"] },
  { href: "/admin/program", title: "Event schedule", text: "Add speakers, talks, and session times", icon: "calendar-days", permissions: ["conferences.manage"] },
  { href: "/admin/certificates", title: "Issue certificates", text: "Issue certificates after attendance and event completion", icon: "shield-halved", permissions: ["certificates.manage"] },
  { href: "/admin/role-certificates", title: "Role certificates", text: "Issue speaker, faculty and verified sponsor certificates", icon: "shield-halved", permissions: ["certificates.manage"] },
  { href: "/admin/sponsors", title: "Manage sponsors", text: "Add sponsorship packages and review requests", icon: "building", permissions: ["sponsors.manage"] },
  { href: "/admin/hotels", title: "Hotel bookings", text: "Add hotels and rooms, then review booking requests", icon: "building", permissions: ["hotels.manage"] },
  { href: "/admin/stalls", title: "Exhibition booths", text: "Add booths and review exhibitor requests", icon: "building", permissions: ["stalls.manage"] },
  { href: "/admin/staff", title: "Assign staff duties", text: "Assign staff to gates, sessions, or the help desk", icon: "user-doctor", permissions: ["staff.manage"] },
  { href: "/admin/setup", title: "Event setup resources", text: "Manage categories, venues, halls and conference committees", icon: "building", permissions: ["conferences.manage"] },
  { href: "/admin/finance", title: "Invoices & payments", text: "Verify payments, record refunds and view invoice history", icon: "chart-line", permissions: ["payments.view"] },
  { href: "/admin/passes", title: "Entry passes & badges", text: "Find issued passes and print individual or selected badges", icon: "qrcode", permissions: ["registrations.view"] },
  { href: "/admin/staff-attendance", title: "Staff attendance", text: "Record assigned staff arrivals and departures", icon: "user-doctor", permissions: ["staff.manage"] },
  { href: "/admin/gates", title: "Manage entry gates", text: "Create entrances and open or close QR entry gates", icon: "qrcode", permissions: ["staff.manage"] },
  { href: "/admin/registration-groups", title: "Group registrations", text: "Review institution groups and their attendee applications", icon: "user-doctor", permissions: ["registrations.view"] },
  { href: "/admin/tracks", title: "Tracks & topics", text: "Organize sessions by medical field and subject", icon: "calendar-days", permissions: ["conferences.manage"] },
  { href: "/admin/speaker-applications", title: "Speaker applications & presentations", text: "Review speaker proposals and private session PDFs", icon: "heart-pulse", permissions: ["conferences.manage"] },
  { href: "/admin/certificate-templates", title: "Certificate templates & credits", text: "Design certificates and configure accredited CME / CPD awards", icon: "shield-halved", permissions: ["certificates.manage"] },
];

const personalLinks = [
  { href: "/my-security", title: "My account security", text: "Enable authenticator two-factor sign-in and manage recovery codes", icon: "shield-halved" },
  { href: "/my-faculty", title: "My faculty declarations & duties", text: "Manage private COI, session duties and travel/accommodation coordination", icon: "heart-pulse" },
  { href: "/my-exhibition-leads", title: "My booth visits & contact consent", text: "Control company contact sharing or scan your assigned booth", icon: "qrcode" },
  { href: "/my-exhibition", title: "My exhibition allocation", text: "Manage physical booths, staff invitations and private branding", icon: "building" },
  { href: "/my-access-areas", title: "My area access & visits", text: "View entitled areas and your own entry/exit history", icon: "qrcode" },
  { href: "/my-onsite-registration", title: "My onsite counter code", text: "Verify your own account at a live-event registration desk", icon: "qrcode" },
  { href: "/my-meals", title: "My meals & coupons", text: "View day-wise meal entitlements and redemption history", icon: "qrcode" },
  { href: "/my-speaker-applications", title: "My speaker applications", text: "Track proposals and upload assigned-session presentation PDFs", icon: "heart-pulse" },
  { href: "/my-registration-groups", title: "My group registrations", text: "Invite institution attendees or accept your group invitation", icon: "user-doctor" },
  { href: "/event-requests", title: "My event requests", text: "Send event requirements and review client quotations", icon: "calendar-days" },
  { href: "/notifications", title: "Notifications", text: "Read updates about your requests and duties", icon: "bell" },
  { href: "/my-registrations", title: "My registrations & passes", text: "Check approval, view invoices, and print your QR pass", icon: "user-doctor" },
  { href: "/my-research", title: "My research", text: "Check your submissions and complete assigned reviews", icon: "heart-pulse" },
  { href: "/my-certificates", title: "My certificates", text: "View, print, and verify your certificates", icon: "shield-halved" },
  { href: "/my-sponsor-bookings", title: "My sponsorship requests", text: "Check whether your sponsorship was approved", icon: "building" },
  { href: "/my-stall-bookings", title: "My booth requests", text: "Check whether your exhibition booth was approved", icon: "building" },
  { href: "/my-hotel-reservations", title: "My hotel bookings", text: "Check your room requests and booking dates", icon: "building" },
  { href: "/my-staff-assignments", title: "My event duties", text: "See your duties and open your assigned gate", icon: "qrcode" },
];

export function canReviewClientRequests(user) {
  return Boolean(user?.roles?.includes("super-admin") || user?.permissions?.includes("client_requests.manage"));
}

export function hasStaffDuties(user) {
  return Boolean(user?.roles?.includes("staff-volunteer") || user?.organizations?.some((organization) => organization.role === "staff-volunteer"));
}

export function getWorkspace(user) {
  const roles = [...new Set([...(user.roles || []), ...(user.organizations || []).map((organization) => organization.role).filter(Boolean)])];
  const primaryRole = Object.keys(roleProfiles).find((role) => roles.includes(role));
  const profile = roleProfiles[primaryRole] || { title: "My event dashboard", label: "Member", icon: "user-doctor", description: "Find events and track your registrations and bookings.", action: "/conferences", actionLabel: "Find an event" };
  function canAccess(required) {
    return roles.includes("super-admin") || required.every((permission) => user.permissions?.includes(permission))
      || user.organizations?.some((organization) => required.every((permission) => user.permissions?.includes(permission) || organization.permissions?.includes(permission)));
  }
  const management = managementLinks.filter((link) => canAccess(link.permissions));
  if (canReviewClientRequests(user)) {
    management.push({ href: "/admin/requests", title: "Client requests & quotations", text: "Review client requirements, quote costs and plan approved events", icon: "calendar-days" });
  }
  if (roles.includes("super-admin")) {
    management.push({ href: "/admin/access", title: "Roles & permissions", text: "Create roles and manage user access to event teams", icon: "shield-halved" });
    management.push({ href: "/admin/settings", title: "Payment gateway settings", text: "Choose a planned gateway; online payments stay disabled until configured", icon: "shield-halved" });
  }
  if (canAccess(["attendance.scan"]) && !roles.includes("staff-volunteer")) {
    management.push({ href: "/admin/attendance", title: "Scan entry pass", text: "Scan a QR pass to record entry and block duplicates", icon: "qrcode" });
  }
  if (!roles.includes("staff-volunteer") && (canAccess(["attendance.scan"]) || canAccess(["reports.view"]))) {
    management.push({ href: "/admin/session-attendance", title: "Session attendance", text: "Scan session entry and view session attendance records", icon: "qrcode" });
  }
  // Staff use assignment-linked check-in so the exact gate is preserved.
  const personal = personalLinks.filter((link) => link.href !== "/my-staff-assignments" || hasStaffDuties(user))
    .sort((a, b) => Number(b.href === profile.action) - Number(a.href === profile.action));
  return { roles, profile, management, personal };
}

export function getAdminNavigation(management) {
  const sections = [
    ["Client event planning", ["/admin/requests"]],
    ["Conference management", ["/admin/organizations", "/admin/conferences", "/admin/setup"]],
    ["Registration management", ["/admin/registrations", "/admin/registration-groups", "/admin/onsite-registration"]],
    ["Pass management", ["/admin/passes"]],
    ["Attendance & access", ["/admin/gates", "/admin/attendance", "/admin/session-attendance", "/admin/access-areas"]],
    ["Catering & meals", ["/admin/catering"]],
    ["Scientific program", ["/admin/program", "/admin/tracks", "/admin/speaker-applications"]],
    ["Abstract & research", ["/admin/research", "/admin/publications"]],
    ["Certificates", ["/admin/certificates", "/admin/role-certificates", "/admin/certificate-templates"]],
    ["Sponsors & exhibitors", ["/admin/sponsors", "/admin/stalls", "/admin/floor-plans"]],
    ["Hotels & rooms", ["/admin/hotels"]],
    ["Finance", ["/admin/finance"]],
    ["Staff & volunteers", ["/admin/staff", "/admin/staff-attendance"]],
    ["Reports", ["/admin/reports"]],
    ["Settings", ["/admin/access", "/admin/settings"]],
  ];
  return sections.map(([title, routes]) => ({
    title, links: routes.map((href) => management.find((item) => item.href === href)).filter(Boolean),
  })).filter((section) => section.links.length);
}
