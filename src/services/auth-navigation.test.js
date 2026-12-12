import test from "node:test";
import assert from "node:assert/strict";
import { isSpeakerOnly, signInDestination } from "./auth-navigation.js";

test("client account entry goes through the dashboard before creating requirements", () => {
  for (const redirect of [null, "", "/event-requests", "/event-requests?new=1", "/event-requests#requests"]) {
    assert.equal(signInDestination(redirect), "/admin");
  }
});

test("other authenticated destinations keep their existing behavior", () => {
  assert.equal(signInDestination("/my-registrations?event=demo"), "/my-registrations?event=demo");
  assert.equal(signInDestination("/admin/requests"), "/admin/requests");
  assert.equal(signInDestination("/client-requirement"), "/client-requirement");
  assert.equal(signInDestination("/conferences/medical-symposium/register"), "/conferences/medical-symposium/register");
  for (const redirect of ["https://example.com", "//example.com", "admin"]) {
    assert.equal(signInDestination(redirect), "/admin");
  }
});

test("speaker-only account entry goes to speaker tools, not admin pages", () => {
  const speaker = { roles: ["doctor-delegate", "speaker"], permissions: [], organizations: [] };
  assert.equal(isSpeakerOnly(speaker), true);
  assert.equal(signInDestination("/admin/speaker-applications", speaker), "/my-speaker-applications");
  assert.equal(signInDestination(null, speaker), "/my-speaker-applications");
});

test("delegate accounts are not routed to company admin management", () => {
  const delegate = {
    roles: ["doctor-delegate"],
    permissions: [],
    organizations: [{ id: "pcs", role: "doctor-delegate", permissions: [] }],
  };
  assert.equal(signInDestination("/admin", delegate), "/admin");
  assert.equal(signInDestination("/admin/registrations", delegate), "/admin");
});
