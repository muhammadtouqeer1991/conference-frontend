import test from "node:test";
import assert from "node:assert/strict";
import { MAX_CLIENT_BUDGET, budgetStops, BUDGET_SLIDER_MAX, budgetToPosition, positionToBudget, formatBudgetMoney, formatPlanningMoney, budgetRange, moneyToMinor, quotePayload, requestPayload, localDateInput, requirementsFromForm } from "./client-planning-input.js";

test("PKR budgets display readable lakh/crore units without changing other money formatting", () => {
  for (const [major, expected] of [[0, "PKR 0"], [1000, "PKR 1,000"], [100000, "PKR 1 lakh"], [1000000, "PKR 10 lakh"], [10000000, "PKR 1 crore"], [25000000, "PKR 2.5 crore"], [1000000000, "PKR 1 arab"], [100000000000, "PKR 1 kharab"], [MAX_CLIENT_BUDGET, "PKR 1 trillion"]]) {
    assert.equal(formatBudgetMoney(major * 100, "PKR"), expected);
  }
  assert.equal(formatBudgetMoney(100025, "PKR"), "PKR 1,000.25");
  assert.equal(formatBudgetMoney(null, "PKR"), "Not specified");
  assert.equal(formatBudgetMoney(100000000, "USD"), formatPlanningMoney(100000000, "USD"));
});

test("non-linear budget scale gives small budgets space, preserves exact inputs and reaches trillion", () => {
  budgetStops.forEach((value, index) => {
    assert.equal(budgetToPosition(value), index * 1000);
    assert.equal(positionToBudget(index * 1000), value);
  });
  assert.ok(budgetToPosition(1000000) / BUDGET_SLIDER_MAX >= .3);
  assert.ok(budgetToPosition(10000000) / BUDGET_SLIDER_MAX >= .4);
  for (const value of [0.01, 1000.25, 12345.67, 99999.99, 9876543.21, 999999999999.99]) {
    assert.equal(positionToBudget(budgetToPosition(value)), value);
  }
  let previous = -1;
  for (let position = 0; position <= BUDGET_SLIDER_MAX; position += 10) {
    const value = positionToBudget(position);
    assert.ok(value > previous);
    assert.ok(Number.isSafeInteger(Math.round(value * 100)));
    previous = value;
  }
  assert.equal(positionToBudget(-1), 0);
  assert.equal(positionToBudget(BUDGET_SLIDER_MAX + 1), MAX_CLIENT_BUDGET);
});

test("planning money preserves exact minor units and optional undecided budgets", () => {
  assert.equal(moneyToMinor("2500.25"), 250025);
  assert.equal(moneyToMinor("0.01"), 1);
  assert.equal(moneyToMinor("0"), 0);
  assert.equal(moneyToMinor("", true), null);
  assert.equal(moneyToMinor("1000000000.00"), 100000000000);
  for (const value of ["", "-1", "1.234", "1e3", "abc", "1000000000.01"]) assert.throws(() => moneyToMinor(value));
});

test("client requirements payload keeps budget separate and converts local dates to UTC", () => {
  const payload = requestPayload({
    expected_attendees: "100", budget_min: "", budget_max: "500000.50",
    preferred_starts_at: "2027-02-01T09:00", preferred_ends_at: "2027-02-01T18:00",
    currency: "PKR", requirements: [{ service: "venue", details: "One hall" }],
  });

  assert.equal(payload.budget_min_minor, null);
  assert.equal(payload.budget_max_minor, 50000050);
  assert.equal(payload.expected_attendees, 100);
  assert.equal(payload.preferred_starts_at, new Date("2027-02-01T09:00").toISOString());
  assert.equal(localDateInput(payload.preferred_starts_at), "2027-02-01T09:00");
  assert.equal("budget_max" in payload, false);
});

test("client budget range accepts exact zero-to-trillion boundaries and rejects invalid ranges", () => {
  assert.equal(MAX_CLIENT_BUDGET, 1000000000000);
  assert.deepEqual(budgetRange("0", "1000000000000.00"), { budget_min_minor: 0, budget_max_minor: 100000000000000 });
  assert.deepEqual(budgetRange("999999999999.99", "1000000000000"), { budget_min_minor: 99999999999999, budget_max_minor: 100000000000000 });
  assert.deepEqual(budgetRange("", ""), { budget_min_minor: null, budget_max_minor: null });
  assert.deepEqual(budgetRange("", "0"), { budget_min_minor: null, budget_max_minor: 0 });
  for (const value of ["-0.01", "1000000000000.01", "1e12", "1.001", "abc", "Infinity"]) {
    assert.throws(() => budgetRange(value, ""));
    assert.throws(() => budgetRange("", value));
  }
  assert.throws(() => budgetRange("1000000000000", "999999999999.99"), /less than minimum/);
  const payload = requestPayload({ expected_attendees: "5", budget_min: "0", budget_max: "1000000000000", requirements: [] });
  assert.equal(payload.budget_max_minor, 100000000000000);
  assert.equal(payload.budget_min_minor, 0);
  assert.throws(() => moneyToMinor("1000000000000"), /cannot exceed/);
});

test("quote payload sends unit costs without trusting a client-computed total", () => {
  const payload = quotePayload({ items: [{ description: "Venue", quantity: "2", unit_amount: "2000.25" }],
    advance: "500", terms: "Deposit terms", starts_at: "2027-02-01T09:00", ends_at: "2027-02-01T18:00",
    timezone: "Asia/Karachi", expires_at: "2027-01-01T12:00" }, "PKR");
  assert.deepEqual(payload.items[0], { description: "Venue", quantity: 2, unit_amount_minor: 200025 });
  assert.equal(payload.advance_minor, 50000);
  assert.equal("total_minor" in payload, false);
});

test("quotation dates validate ordering independently of the browser clock", () => {
  const form = {
    items: [{ description: "Venue", quantity: 1, unit_amount: "1" }],
    advance: "0", terms: "Terms", timezone: "UTC",
    starts_at: "2030-01-03T00:00:00Z", ends_at: "2030-01-04T00:00:00Z", expires_at: "2030-01-02T00:00:00Z",
  };
  assert.equal(quotePayload({ ...form, expires_at: "2030-01-02T23:59:59.999Z" }, "PKR").expires_at, "2030-01-02T23:59:59.999Z");
  assert.throws(() => quotePayload({ ...form, ends_at: form.starts_at }, "PKR"), /Event end must be after/);
  assert.throws(() => quotePayload({ ...form, ends_at: "2030-01-02T00:00:00Z" }, "PKR"), /Event end must be after/);
  assert.throws(() => quotePayload({ ...form, expires_at: form.starts_at }, "PKR"), /valid until must be before/);
  assert.throws(() => quotePayload({ ...form, expires_at: form.ends_at }, "PKR"), /valid until must be before/);
  assert.throws(() => quotePayload({ ...form, expires_at: "invalid" }, "PKR"), /Enter valid event and quotation dates/);
});

test("document checklists become quotation service requirements without modifying form state", () => {
  const form = { requirements: [{ service: "equipment", details: "Two screens" }],
    client_brief: { registration_options: ["online"], audio_visual: ["led_screens"], branding: ["social_media"] } };
  const requirements = requirementsFromForm(form);
  assert.equal(requirements.find((item) => item.service === "equipment").details, "LED screens. Two screens");
  assert.equal(requirements.find((item) => item.service === "registration").details, "Online registration");
  assert.equal(requirements.find((item) => item.service === "branding").details, "Social media coverage");
  assert.equal(form.requirements[0].details, "Two screens");
});

test("brief participant estimates serialize as numbers while preserving selections", () => {
  const brief = { participants: { local_delegates: "100", international_delegates: "20", speakers: "5", vip_guests: "0" },
    target_audience: "Doctors", registration_options: ["on_site"], registration_fee: "paid",
    audio_visual: [], branding: [], accommodation: false };
  const payload = requestPayload({ expected_attendees: "125", requirements: [], budget_min: "", budget_max: "", client_brief: brief });
  assert.deepEqual(payload.client_brief.participants, { local_delegates: 100, international_delegates: 20, speakers: 5, vip_guests: 0 });
  assert.deepEqual(payload.client_brief.registration_options, ["on_site"]);
  assert.equal(brief.participants.local_delegates, "100");
  assert.equal(payload.requirements[0].service, "registration");
});
