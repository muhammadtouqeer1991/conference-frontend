import test from "node:test";
import assert from "node:assert/strict";
import { registrationUnavailableReason } from "./registration-availability.js";

const event = {
  status: "published",
  starts_at: "2027-02-01T04:00:00Z",
  registration_opens_at: "2027-01-01T00:00:00Z",
  registration_closes_at: "2027-01-31T23:00:00Z",
};
const categories = [{ id: "doctor", is_active: true, available: true }];

test("registration opens and closes at the backend's inclusive boundaries", () => {
  const opens = Date.parse(event.registration_opens_at);
  const closes = Date.parse(event.registration_closes_at);
  assert.match(registrationUnavailableReason(event, categories, opens - 1), /not opened/);
  assert.equal(registrationUnavailableReason(event, categories, opens), "");
  assert.equal(registrationUnavailableReason(event, categories, closes), "");
  assert.match(registrationUnavailableReason(event, categories, closes + 1), /deadline/);
});

test("unpublished events and the exact event-start boundary cannot accept online applications", () => {
  assert.match(registrationUnavailableReason({ ...event, status: "draft" }, categories, Date.parse(event.registration_opens_at)), /not published/);
  const unrestricted = { ...event, registration_opens_at: null, registration_closes_at: null };
  const starts = Date.parse(event.starts_at);
  assert.equal(registrationUnavailableReason(unrestricted, categories, starts - 1), "");
  assert.match(registrationUnavailableReason(unrestricted, categories, starts), /started/);
});

test("missing, inactive and full categories do not offer a submittable form", () => {
  const now = Date.parse("2027-01-15T00:00:00Z");
  for (const unavailable of [[], [{ is_active: false }], [{ available: false }]]) {
    assert.match(registrationUnavailableReason(event, unavailable, now), /No registration categories/);
  }
  assert.equal(registrationUnavailableReason(event, [{ available: false }, ...categories], now), "");
});
