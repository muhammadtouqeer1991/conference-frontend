import test from "node:test";
import assert from "node:assert/strict";
import { canReviewClientRequests, getWorkspace, getAdminNavigation, hasStaffDuties } from "./workspace.js";
import { canAccessEventTeam } from "./permissions.js";

test("event draft access requires membership as well as the team's permission", () => {
  const team = { id: "team-1" };
  assert.equal(canAccessEventTeam({ roles: ["super-admin"] }, team, "conferences.manage"), true);
  assert.equal(canAccessEventTeam({ permissions: ["conferences.manage"], organizations: [] }, team, "conferences.manage"), false);
  assert.equal(canAccessEventTeam({ permissions: ["conferences.manage"], organizations: [{ id: "team-1" }] }, team, "conferences.manage"), true);
  assert.equal(canAccessEventTeam({ organizations: [{ id: "team-1", permissions: ["conferences.manage"] }] }, team, "conferences.manage"), true);
  assert.equal(canAccessEventTeam({ organizations: [{ id: "team-2", permissions: ["conferences.manage"] }] }, team, "conferences.manage"), false);
  assert.equal(canAccessEventTeam({ roles: ["super-admin"] }, null, "conferences.manage"), false);
});

test("client review is available to global request managers and super admins only", () => {
  assert.equal(canReviewClientRequests({ roles: ["super-admin"] }), true);
  assert.equal(canReviewClientRequests({ permissions: ["client_requests.manage"] }), true);
  assert.equal(canReviewClientRequests({ organizations: [{ permissions: ["client_requests.manage"] }] }), false);
  assert.equal(canReviewClientRequests({ roles: ["doctor-delegate"] }), false);
});

test("each role selects its own dashboard profile", () => {
  for (const role of ["super-admin", "conference-organizer", "doctor-delegate", "speaker", "sponsor-exhibitor", "staff-volunteer"]) {
    const result = getWorkspace({ roles: [role], permissions: [], organizations: [] });
    assert.equal(result.profile.label.length > 0, true);
    assert.equal(result.roles[0], role);
    if (role !== "super-admin") assert.equal(result.management.length, 0);
  }
});

test("organization permissions grant management menus but cannot be combined across tenants", () => {
  const result = getWorkspace({
    roles: ["doctor-delegate"],
    permissions: [],
    organizations: [
      { role: "conference-organizer", permissions: ["conferences.manage", "reports.view"] },
      { role: "conference-organizer", permissions: ["payments.view"] },
    ],
  });
  assert.equal(result.profile.label, "Conference Organizer");
  assert.equal(result.management.some((link) => link.href === "/admin/conferences"), true);
  assert.equal(result.management.some((link) => link.href === "/admin/reports"), false);
});

test("staff check-in is reached through exact assignments, not a generic scanner shortcut", () => {
  const result = getWorkspace({ roles: [], permissions: [], organizations: [{ role: "staff-volunteer", permissions: ["attendance.scan", "conferences.view"] }] });
  assert.equal(result.profile.action, "/my-staff-assignments");
  assert.equal(result.management.length, 0);
  assert.equal(result.personal.some((link) => link.href === "/my-staff-assignments"), true);
  assert.equal(hasStaffDuties({ organizations: [{ role: "staff-volunteer" }] }), true);
  assert.equal(hasStaffDuties({ roles: ["doctor-delegate"] }), false);
});

test("delegate, speaker, and sponsor keep personal functionality without admin menus", () => {
  for (const role of ["doctor-delegate", "speaker", "sponsor-exhibitor"]) {
    const result = getWorkspace({ roles: [role], permissions: ["conferences.view", "profile.manage"] });
    assert.equal(result.management.length, 0);
    assert.equal(result.personal.some((link) => link.href === "/my-staff-assignments"), false);
  }
});

test("admin features use clear action names and keep their existing routes", () => {
  const result = getWorkspace({ roles: ["super-admin"], permissions: [], organizations: [] });
  assert.deepEqual(result.management.map(({ href, title }) => [href, title]), [
    ["/admin/floor-plans", "Exhibition floor maps"],
    ["/admin/access-areas", "Area access & occupancy"],
    ["/admin/onsite-registration", "Onsite registration counter"],
    ["/admin/catering", "Meals & QR redemption"],
    ["/admin/organizations", "Event teams"],
    ["/admin/conferences", "Manage events"],
    ["/admin/registrations", "Approve registrations"],
    ["/admin/reports", "Event reports"],
    ["/admin/research", "Review research"],
    ["/admin/publications", "Books & proceedings"],
    ["/admin/program", "Event schedule"],
    ["/admin/certificates", "Issue certificates"],
    ["/admin/role-certificates", "Role certificates"],
    ["/admin/sponsors", "Manage sponsors"],
    ["/admin/hotels", "Hotel bookings"],
    ["/admin/stalls", "Exhibition booths"],
    ["/admin/staff", "Assign staff duties"],
    ["/admin/setup", "Event setup resources"],
    ["/admin/finance", "Invoices & payments"],
    ["/admin/passes", "Entry passes & badges"],
    ["/admin/staff-attendance", "Staff attendance"],
    ["/admin/gates", "Manage entry gates"],
    ["/admin/registration-groups", "Group registrations"],
    ["/admin/tracks", "Tracks & topics"],
    ["/admin/speaker-applications", "Speaker applications & presentations"],
    ["/admin/certificate-templates", "Certificate templates & credits"],
    ["/admin/requests", "Client requests & quotations"],
    ["/admin/access", "Roles & permissions"],
    ["/admin/settings", "Payment gateway settings"],
    ["/admin/attendance", "Scan entry pass"],
    ["/admin/session-attendance", "Session attendance"],
  ]);
  assert.deepEqual(result.personal.map(({ title }) => title), [
    "My account security",
    "My faculty declarations & duties",
    "My booth visits & contact consent",
    "My exhibition allocation",
    "My area access & visits",
    "My onsite counter code", "My meals & coupons", "My speaker applications", "My group registrations", "My event requests", "Notifications", "My registrations & passes", "My research", "My certificates",
    "My sponsorship requests", "My booth requests", "My hotel bookings",
  ]);
});

test("floor-map management reuses stall permission without granting sponsor finance or access roles", () => {
  const workspace = getWorkspace({ roles: [], organizations: [{ permissions: ["conferences.view", "stalls.manage"] }] });
  assert.deepEqual(workspace.management.map((row) => row.href), ["/admin/floor-plans", "/admin/stalls"]);
  assert.equal(workspace.personal.some((row) => row.href === "/my-exhibition"), true);
});

test("booth contact consent is personally discoverable without granting general scanning or management", () => {
  const workspace = getWorkspace({ roles: ["doctor-delegate"], permissions: [] });
  assert.equal(workspace.personal.some((row) => row.href === "/my-exhibition-leads"), true);
  assert.equal(workspace.management.length, 0);
});

test("area menus require dedicated permission and stay in attendance navigation", () => {
  const user = { roles: [], organizations: [{ permissions: ["conferences.view", "attendance.scan", "catering.view"] }] };
  assert.equal(getWorkspace(user).management.some((row) => row.href === "/admin/access-areas"), false);
  user.organizations[0].permissions.push("areas.view", "areas.scan");
  const workspace = getWorkspace(user);
  assert.equal(workspace.management.some((row) => row.href === "/admin/access-areas"), true);
  assert.equal(getAdminNavigation(workspace.management).find((row) => row.title === "Attendance & access").links.some((row) => row.href === "/admin/access-areas"), true);
});

test("onsite counter menus require explicit counter permissions and do not grant general review or finance", () => {
  const ordinary = getWorkspace({ roles: [], organizations: [{ permissions: ["conferences.view", "registrations.view", "attendance.scan"] }] });
  assert.equal(ordinary.management.some((link) => link.href === "/admin/onsite-registration"), false);
  const counter = getWorkspace({ roles: [], organizations: [{ permissions: ["conferences.view", "onsite.view", "onsite.register", "onsite.approve"] }] });
  assert.deepEqual(counter.management.map((link) => link.href), ["/admin/onsite-registration"]);
  assert.equal(counter.personal.some((link) => link.href === "/my-onsite-registration"), true);
});

test("catering menus require explicit catering access, not ordinary gate staff permission", () => {
  const staff = { roles: ["staff-volunteer"], organizations: [{ permissions: ["conferences.view", "attendance.scan"] }] };
  assert.equal(getWorkspace(staff).management.some((link) => link.href === "/admin/catering"), false);
  staff.organizations[0].permissions.push("catering.view", "catering.redeem");
  assert.equal(getWorkspace(staff).management.some((link) => link.href === "/admin/catering"), true);
});

test("grouped navigation includes each working management route exactly once and no empty groups", () => {
  const workspace = getWorkspace({ roles: ["super-admin"] });
  const groups = getAdminNavigation(workspace.management);
  assert.equal(groups.every((group) => group.links.length > 0), true);
  assert.deepEqual(groups.flatMap((group) => group.links.map((link) => link.href)).sort(), workspace.management.map((link) => link.href).sort());
  assert.deepEqual(getAdminNavigation([]), []);
});

test("global and same-team permissions combine without combining permissions across teams", () => {
  const workspace = getWorkspace({ roles: [], permissions: ["reports.view"], organizations: [
    { id: "one", permissions: ["payments.view"] },
  ] });
  assert.equal(workspace.management.some((link) => link.href === "/admin/reports"), true);
});

test("custom team roles use permission menus without gaining Super Admin settings", () => {
  const result = getWorkspace({ roles: [], permissions: [], organizations: [
    { role: "custom-reviewer", permissions: ["conferences.view", "registrations.view", "registrations.approve"] },
  ] });
  assert.deepEqual(result.management.map((item) => item.href), ["/admin/registrations", "/admin/passes", "/admin/registration-groups"]);
  assert.equal(result.management.some((item) => item.href === "/admin/access"), false);
});

test("client request management requires a global grant, not team membership alone", () => {
  assert.equal(getWorkspace({ roles: [], organizations: [{ permissions: ["client_requests.manage"] }] }).management.some((item) => item.href === "/admin/requests"), false);
  assert.equal(getWorkspace({ roles: [], permissions: ["client_requests.manage"] }).management.some((item) => item.href === "/admin/requests"), true);
});

test("gate management is restricted to staff managers while session reports need scan or report permission", () => {
  const staffManager = getWorkspace({ roles: [], organizations: [{ permissions: ["conferences.view", "staff.manage"] }] });
  assert.equal(staffManager.management.some((item) => item.href === "/admin/gates"), true);
  assert.equal(staffManager.management.some((item) => item.href === "/admin/staff-attendance"), true);
  const scanner = getWorkspace({ roles: [], organizations: [{ permissions: ["conferences.view", "attendance.scan"] }] });
  assert.equal(scanner.management.some((item) => item.href === "/admin/gates"), false);
  assert.equal(scanner.management.some((item) => item.href === "/admin/session-attendance"), true);
  const reporter = getWorkspace({ roles: [], organizations: [{ permissions: ["conferences.view", "reports.view"] }] });
  assert.equal(reporter.management.some((item) => item.href === "/admin/session-attendance"), true);
  assert.equal(reporter.management.some((item) => item.href === "/admin/attendance"), false);
});
