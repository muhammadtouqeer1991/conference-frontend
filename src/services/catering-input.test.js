import test from "node:test";
import assert from "node:assert/strict";
import { mealPayload, localMealTime } from "./catering-input.js";

test("meal windows preserve exact date bounds, categories and browser-local round trips", () => {
  const event = { starts_at: "2027-05-12T09:00:00Z", ends_at: "2027-05-14T17:00:00Z" };
  const form = { name: " Day 1 Lunch ", location: " Dining Hall ", meal_type: "lunch", is_active: true,
    category_ids: ["clinical"], starts_at: localMealTime(event.starts_at), ends_at: localMealTime(event.ends_at) };
  const payload = mealPayload(form, event);
  assert.equal(payload.starts_at, "2027-05-12T09:00:00.000Z");
  assert.equal(payload.ends_at, "2027-05-14T17:00:00.000Z");
  assert.equal(payload.name, "Day 1 Lunch");
  for (const invalid of [
    { category_ids: [] }, { category_ids: ["clinical", "clinical"] }, { meal_type: "bad type" },
    { starts_at: "invalid" }, { ends_at: form.starts_at }, { location: " " },
    { starts_at: localMealTime("2027-05-12T08:59:59Z") }, { ends_at: localMealTime("2027-05-14T17:00:01Z") },
  ]) assert.throws(() => mealPayload({ ...form, ...invalid }, event));
  assert.equal(mealPayload({ ...form, meal_type: "networking_brunch" }, event).meal_type, "networking_brunch");
});

test("faculty meals clear category/sponsor input and sponsored meals require attribution", () => {
  const event = { starts_at: "2027-05-12T09:00:00Z", ends_at: "2027-05-14T17:00:00Z" };
  const form = { name: "Faculty dinner", location: "Dining Hall", meal_type: "faculty_dinner", is_active: true,
    category_ids: ["stale"], sponsor_booking_id: "stale", starts_at: localMealTime(event.starts_at), ends_at: localMealTime(event.ends_at) };
  assert.deepEqual(mealPayload(form, event).category_ids, []);
  assert.equal(mealPayload(form, event).sponsor_booking_id, null);
  assert.equal(mealPayload({ ...form, meal_type: "sponsored_meal" }, event).sponsor_booking_id, "stale");
  assert.throws(() => mealPayload({ ...form, meal_type: "sponsored_meal", sponsor_booking_id: "" }, event));
  assert.throws(() => mealPayload({ ...form, meal_type: "sponsored_meal", category_ids: [] }, event));
});
