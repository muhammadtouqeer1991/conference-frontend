import test from "node:test";
import assert from "node:assert/strict";
import { registrationNextStep } from "./registration-progress.js";

test("submitted and rejected applications explain the next step without promising entry", () => {
  assert.match(registrationNextStep({ status: "submitted" }), /awaiting review/);
  assert.match(registrationNextStep({ status: "rejected" }), /not approved/);
});

test("approved paid applications distinguish required from optional payment", () => {
  const registration = { status: "approved", fee_minor: 5000, invoice: { status: "open" } };
  assert.match(registrationNextStep({ ...registration, requires_payment: true }), /independently verify full payment/);
  assert.match(registrationNextStep({ ...registration, requires_payment: false }), /not proof of payment/);
  assert.doesNotMatch(registrationNextStep({ ...registration, requires_payment: true, invoice: { status: "paid" } }), /verify full payment/);
  assert.match(registrationNextStep({ ...registration, requires_payment: false, invoice: { status: "refunded" } }), /contact the organizing team/);
});
