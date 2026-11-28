import test from "node:test";
import assert from "node:assert/strict";
import { pricingPayload, pricingLocalTime } from "./registration-pricing-input.js";

test("pricing fees parse exact minor units, preserve zero and normalize local cutoffs", () => {
  const form = { fee: "123.45", early_enabled: true, early_fee: "0", early_ends_at: pricingLocalTime("2027-05-01T09:00:00Z"),
    late_enabled: true, late_fee: "200.01", late_starts_at: pricingLocalTime("2027-05-02T09:00:00Z") };
  const payload = pricingPayload(form);
  assert.equal(payload.fee_minor, 12345);
  assert.equal(payload.early_fee_minor, 0);
  assert.equal(payload.late_fee_minor, 20001);
  assert.equal(payload.early_ends_at, "2027-05-01T09:00:00.000Z");
  assert.equal(payload.late_starts_at, "2027-05-02T09:00:00.000Z");
  const precise = "2027-05-01T09:00:00.123456Z";
  assert.equal(pricingPayload({ ...form, early_ends_at_original: precise, early_ends_at: pricingLocalTime(precise) }).early_ends_at, precise);
  assert.equal(pricingPayload({ ...form, early_enabled: false, early_fee: "bad", early_ends_at: "bad" }).early_fee_minor, null);
  for (const change of [{ fee: "-1" }, { fee: "" }, { fee: "1.001" }, { fee: "1e3" }, { fee: "10000000000" },
    { early_ends_at: "bad" }, { late_fee: "bad" }, { late_starts_at: form.early_ends_at }]) {
    assert.throws(() => pricingPayload({ ...form, ...change }));
  }
});
