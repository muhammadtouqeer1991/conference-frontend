import test from "node:test";
import assert from "node:assert/strict";
import { selectRequestedGate } from "./gate-selection.js";

test("assignment links preserve the exact gate and never substitute another", () => {
  const gates = [{ name: "Main", is_active: true }, { name: "Closed", is_active: false }];
  assert.deepEqual(selectRequestedGate(gates, true, "Main"), { gate: "Main", error: "" });
  assert.match(selectRequestedGate(gates, true, "Closed").error, /closed/);
  assert.deepEqual(selectRequestedGate(gates, true, "Missing").gate, "");
  assert.equal(selectRequestedGate([], false, "Legacy gate").gate, "Legacy gate");
  assert.equal(selectRequestedGate(gates, true, "").gate, "");
});
