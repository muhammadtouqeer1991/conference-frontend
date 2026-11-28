import test from "node:test";
import assert from "node:assert/strict";
import { areaPayload } from "./area-access-input.js";

const event = { starts_at: "2026-11-02T08:00:00Z", ends_at: "2026-11-02T18:00:00Z" };
const form = { name: " VIP Lounge ", location: " Hall A ", area_type: "vip", starts_at: event.starts_at, ends_at: event.ends_at, capacity: "1", category_ids: [], pass_type_ids: [], is_active: true };

test("area payload preserves deny-by-default empty rules and exact event boundaries", () => {
  const result = areaPayload(form, event);
  assert.equal(result.name, "VIP Lounge");
  assert.equal(result.location, "Hall A");
  assert.equal(result.capacity, 1);
  assert.deepEqual(result.category_ids, []);
  assert.deepEqual(result.pass_type_ids, []);
  assert.equal(Date.parse(result.starts_at), Date.parse(event.starts_at));
});

test("area input rejects invalid capacity, windows, types and duplicate rules", () => {
  for (const capacity of ["", "0", "1.5", "1000001", "abc"]) assert.throws(() => areaPayload({ ...form, capacity }, event), /Capacity/);
  assert.throws(() => areaPayload({ ...form, area_type: "constructor" }, event), /supported/);
  assert.throws(() => areaPayload({ ...form, starts_at: "invalid" }, event), /opening/);
  assert.throws(() => areaPayload({ ...form, ends_at: form.starts_at }, event), /closing/);
  assert.throws(() => areaPayload({ ...form, ends_at: "2026-11-03T18:00:00Z" }, event), /event dates/);
  assert.throws(() => areaPayload({ ...form, category_ids: ["one", "one"] }, event), /duplicate/);
  assert.throws(() => areaPayload({ ...form, pass_type_ids: ["one", "one"] }, event), /duplicate/);
});
