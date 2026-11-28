import test from "node:test";
import assert from "node:assert/strict";
import { parseGroupEmails, isGroupRegistrationOpen } from "./registration-group-input.js";

test("group email input accepts lines, commas and semicolons without silently dropping duplicate invites", () => {
  assert.deepEqual(parseGroupEmails(" doctor@medconf.test,\n speaker@medconf.test;doctor@medconf.test "), [
    "doctor@medconf.test", "speaker@medconf.test", "doctor@medconf.test",
  ]);
  assert.deepEqual(parseGroupEmails(" \n,; "), []);
});

test("group event selector preserves exact registration date boundaries", () => {
  const now = Date.parse("2026-11-01T10:00:00Z");
  const event = { status: "published", starts_at: "2026-12-01T10:00:00Z", registration_opens_at: "2026-11-01T10:00:00Z", registration_closes_at: "2026-11-01T10:00:00Z" };
  assert.equal(isGroupRegistrationOpen(event, now), true);
  assert.equal(isGroupRegistrationOpen({ ...event, registration_opens_at: "2026-11-01T10:00:01Z" }, now), false);
  assert.equal(isGroupRegistrationOpen({ ...event, registration_closes_at: "2026-11-01T09:59:59Z" }, now), false);
  assert.equal(isGroupRegistrationOpen({ ...event, starts_at: "2026-11-01T10:00:00Z" }, now), false);
  assert.equal(isGroupRegistrationOpen({ ...event, starts_at: "invalid" }, now), false);
  assert.equal(isGroupRegistrationOpen({ ...event, status: "draft" }, now), false);
  assert.equal(isGroupRegistrationOpen({ ...event, registration_opens_at: null, registration_closes_at: null }, now), true);
});
