import { toEventApiDate } from "./event-setup.js";

export const mealTypes = { breakfast: "Breakfast", morning_tea: "Morning tea", lunch: "Lunch", afternoon_tea: "Afternoon tea", hi_tea: "Hi-Tea", dinner: "Dinner", gala_dinner: "Gala dinner", musical_night: "Musical night", faculty_dinner: "Faculty dinner", sponsored_meal: "Sponsored meal" };

export function mealPayload(form, event) {
  const start = Date.parse(form.starts_at);
  const end = Date.parse(form.ends_at);
  if (!form.name.trim() || !form.location.trim()) throw new Error("Enter a meal name and serving location.");
  if (!/^[a-z][a-z0-9_]*$/.test(form.meal_type) || form.meal_type.length > 30) throw new Error("Enter a meal type using letters, numbers and underscores.");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error("Choose a valid opening time and a later closing time.");
  if (start < Date.parse(event.starts_at) || end > Date.parse(event.ends_at)) throw new Error("The meal window must fit within the conference dates.");
  const faculty = form.meal_type === "faculty_dinner";
  if (!faculty && (!form.category_ids.length || new Set(form.category_ids).size !== form.category_ids.length)) throw new Error("Choose eligible delegate categories without duplicates.");
  if (form.meal_type === "sponsored_meal" && !form.sponsor_booking_id) throw new Error("Choose an approved event sponsor booking.");
  return { ...form, name: form.name.trim(), location: form.location.trim(), starts_at: toEventApiDate(form.starts_at), ends_at: toEventApiDate(form.ends_at),
    category_ids: faculty ? [] : form.category_ids, sponsor_booking_id: form.meal_type === "sponsored_meal" ? form.sponsor_booking_id : null };
}

export function localMealTime(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export function mealTime(value, timezone) {
  return new Date(value).toLocaleString(undefined, { timeZone: timezone });
}
