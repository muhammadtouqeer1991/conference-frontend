import test from "node:test";
import assert from "node:assert/strict";
import { draftSetupPayload, toEventApiDate, validateEventStep } from "./event-setup.js";

test("draft setup updates only changed venue and registration dates", () => {
  const original = { venue: { id: "venue-1" }, registration_opens_at: "2027-01-01T04:00:25.123Z" };
  const form = { venue_id: "venue-1", registration_opens_at: "2027-01-01T09:00", registration_opens_at_initial: "2027-01-01T09:00", registration_closes_at: "", registration_closes_at_initial: "" };
  assert.deepEqual(draftSetupPayload(form, original), {});
  assert.deepEqual(draftSetupPayload({ ...form, venue_id: "", registration_opens_at: "" }, original), { venue_id: null, registration_opens_at: null });
  assert.deepEqual(draftSetupPayload({ ...form, venue_id: "venue-2", registration_closes_at: "2027-01-31T12:00" }, original), { venue_id: "venue-2", registration_closes_at: toEventApiDate("2027-01-31T12:00") });
});

const validForm = {
  name: "Medical Education Event", starts_at: "2027-02-01T09:00", ends_at: "2027-02-01T17:00",
  timezone: "Asia/Karachi", currency: "PKR", capacity: "100",
  registration_opens_at: "2027-01-01T09:00", registration_closes_at: "2027-01-31T17:00",
};

test("valid event steps accept required fields and optional blank limits", () => {
  for (let step = 0; step < 3; step += 1) assert.deepEqual(validateEventStep(validForm, step), {});
  assert.deepEqual(validateEventStep({ ...validForm, capacity: "", registration_opens_at: "", registration_closes_at: "" }, 2), {});
  assert.equal(toEventApiDate(""), null);
});

test("event date validation rejects missing dates, reversed dates, and invalid display zones", () => {
  assert.ok(validateEventStep({ ...validForm, name: " " }, 0).name);
  assert.ok(validateEventStep({ ...validForm, starts_at: "" }, 1).starts_at);
  assert.ok(validateEventStep({ ...validForm, ends_at: validForm.starts_at }, 1).ends_at);
  assert.ok(validateEventStep({ ...validForm, ends_at: "2027-01-31T09:00" }, 1).ends_at);
  assert.ok(validateEventStep({ ...validForm, timezone: "invalid/place" }, 1).timezone);
});

test("registration window boundaries match the backend date rules", () => {
  assert.ok(validateEventStep({ ...validForm, registration_opens_at: "2027-02-02T09:00" }, 2).registration_opens_at);
  assert.ok(validateEventStep({ ...validForm, registration_closes_at: "2027-02-02T09:00" }, 2).registration_closes_at);
  assert.ok(validateEventStep({ ...validForm, registration_closes_at: "2026-12-31T09:00" }, 2).registration_closes_at);
  assert.deepEqual(validateEventStep({ ...validForm, registration_opens_at: validForm.starts_at, registration_closes_at: validForm.starts_at }, 2), {});
});

test("capacity and currency validate exact allowed shapes and bounds", () => {
  for (const capacity of ["0", "-1", "1.5", "10000001", "abc"]) assert.ok(validateEventStep({ ...validForm, capacity }, 2).capacity);
  for (const capacity of ["1", "10000000"]) assert.deepEqual(validateEventStep({ ...validForm, capacity }, 2), {});
  for (const currency of ["PK", "123", "pkr", "PKRR"]) assert.ok(validateEventStep({ ...validForm, currency }, 2).currency);
});

test("browser-local dates preserve the intended instant when sent to the UTC API", () => {
  const previousTimezone = process.env.TZ;
  try {
    process.env.TZ = "Asia/Karachi";
    assert.equal(toEventApiDate("2027-02-01T09:00"), "2027-02-01T04:00:00.000Z");
    process.env.TZ = "UTC";
    assert.equal(toEventApiDate("2027-02-01T09:00"), "2027-02-01T09:00:00.000Z");
  } finally {
    if (previousTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimezone;
  }
});
