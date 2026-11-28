import test from "node:test";
import assert from "node:assert/strict";
import { facultyLogisticsPayload, validateFacultyLogistics } from "./faculty-logistics-input.js";

const event = { starts_at: "2030-03-10T09:00:00Z", ends_at: "2030-03-11T17:00:00Z" };
const form = { travel_required: true, transport: "air", arrival_at: "2030-03-10T08:00:00Z", departure_at: "2030-03-12T08:00:00Z",
  origin: " Sample origin ", destination: " Sample airport ", travel_details: " Sample route ", pickup_required: true,
  drop_required: false, accommodation: "none", hotel_reservation_id: "", request_notes: "", confirmed: true };
const now = Date.parse("2030-03-01T00:00:00Z");

test("faculty logistics normalizes timezone dates and excludes stale hotel/travel fields", () => {
  const payload = facultyLogisticsPayload({ ...form, arrival_at: "2030-03-10T13:00:00+05:00" });
  assert.equal(payload.arrival_at, "2030-03-10T08:00:00.000Z");
  assert.equal(payload.origin, "Sample origin");
  assert.equal("hotel_reservation_id" in payload, false);
  const noTravel = facultyLogisticsPayload({ ...form, travel_required: false, accommodation: "external", request_notes: " External coordination " });
  assert.equal("arrival_at" in noTravel, false);
  assert.equal("transport" in noTravel, false);
  assert.equal("origin" in noTravel, false);
  assert.equal(noTravel.pickup_required, false);
  assert.equal(noTravel.request_notes, "External coordination");
});

test("faculty logistics validates exact date order, overlap, consent and external notes", () => {
  assert.equal(validateFacultyLogistics(form, event, now), "");
  for (const changes of [
    { confirmed: false }, { arrival_at: "invalid" }, { departure_at: form.arrival_at },
    { arrival_at: "2030-02-28T08:00:00Z" }, { departure_at: "2030-03-10T08:01:00Z" },
    { arrival_at: event.ends_at }, { departure_at: event.starts_at },
    { arrival_at: "2030-03-12T01:00:00Z" }, { origin: " " },
    { travel_required: false }, { accommodation: "linked_reservation" },
    { accommodation: "external", request_notes: "short" },
  ]) assert.notEqual(validateFacultyLogistics({ ...form, ...changes }, event, now), "");
  assert.notEqual(validateFacultyLogistics(form, null, now), "");
  assert.equal(validateFacultyLogistics({ ...form, accommodation: "linked_reservation", hotel_reservation_id: "own-reservation" }, event, now), "");
});
