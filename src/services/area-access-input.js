import { toEventApiDate } from "./event-setup.js";

export const areaTypes = { main_hall: "Main conference hall", scientific: "Scientific area", workshop: "Workshop", speaker_lounge: "Speaker lounge", vip: "VIP area", exhibition: "Exhibition hall", sponsored: "Sponsored event" };

export function areaPayload(form, event) {
  if (!form.name.trim() || !form.location.trim()) throw new Error("Enter an area name and location.");
  if (!Object.hasOwn(areaTypes, form.area_type)) throw new Error("Choose a supported access area type.");
  const start = Date.parse(form.starts_at), end = Date.parse(form.ends_at);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error("Choose a valid opening time and later closing time.");
  if (!event || start < Date.parse(event.starts_at) || end > Date.parse(event.ends_at)) throw new Error("The access window must fit within the event dates.");
  const capacity = Number(form.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000000) throw new Error("Capacity must be a whole number between 1 and 1,000,000.");
  for (const ids of [form.category_ids, form.pass_type_ids]) {
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length) throw new Error("Choose rules without duplicate categories or pass types.");
  }
  return { ...form, name: form.name.trim(), location: form.location.trim(), capacity,
    starts_at: toEventApiDate(form.starts_at), ends_at: toEventApiDate(form.ends_at) };
}
