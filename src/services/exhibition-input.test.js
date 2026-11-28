import test from "node:test";
import assert from "node:assert/strict";
import { floorPayload, boothPayload } from "./exhibition-input.js";

const plan = { width_cm: 1000, height_cm: 1000, booths: [{ id: "existing", x_cm: 0, y_cm: 0, width_cm: 300, height_cm: 300 }] };
const form = { number: " A-02 ", exhibition_stall_id: "option", x_cm: "300", y_cm: "0", width_cm: "300", height_cm: "300", location_priority: "1", minimum_tier: "exhibitor", is_active: true };

test("floor and booth payload use exact centimetres and allow touching edges", () => {
  const floor = floorPayload({ name: " Clinical Wing ", location: " Hall A ", width_cm: "1000", height_cm: "1000", is_published: true });
  assert.equal(floor.name, "Clinical Wing");
  assert.equal(floor.width_cm, 1000);
  const booth = boothPayload(form, plan);
  assert.equal(booth.x_cm, 300);
  assert.equal(booth.number, "A-02");
  assert.equal(booth.minimum_tier, "exhibitor");
});

test("floor/booth input rejects overlap, out-of-bounds, fractions and unsupported tiers", () => {
  assert.throws(() => boothPayload({ ...form, x_cm: "299" }, plan), /overlap/);
  assert.throws(() => boothPayload({ ...form, x_cm: "701" }, plan), /fit/);
  assert.throws(() => boothPayload({ ...form, width_cm: "49" }, plan), /valid whole/);
  assert.throws(() => boothPayload({ ...form, x_cm: "" }, plan), /valid whole/);
  assert.throws(() => boothPayload({ ...form, width_cm: "300.5" }, plan), /valid whole/);
  assert.throws(() => boothPayload({ ...form, minimum_tier: "constructor" }, plan), /supported/);
  assert.throws(() => floorPayload({ name: "Floor", location: "Hall", width_cm: "", height_cm: "100" }), /dimensions/);
  assert.equal(boothPayload({ ...form, x_cm: "0" }, plan, "existing").x_cm, 0);
});
