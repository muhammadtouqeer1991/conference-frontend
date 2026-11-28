import { toEventApiDate } from "./event-setup.js";

export function facultyLogisticsPayload(form) {
  return {
    travel_required: form.travel_required,
    ...(form.travel_required ? {
      transport: form.transport,
      arrival_at: toEventApiDate(form.arrival_at),
      departure_at: toEventApiDate(form.departure_at),
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      ...(form.travel_details.trim() ? { travel_details: form.travel_details.trim() } : {}),
    } : {}),
    pickup_required: form.travel_required && form.pickup_required,
    drop_required: form.travel_required && form.drop_required,
    accommodation: form.accommodation,
    ...(form.accommodation === "linked_reservation" ? { hotel_reservation_id: form.hotel_reservation_id } : {}),
    ...(form.request_notes.trim() ? { request_notes: form.request_notes.trim() } : {}),
    confirmed: form.confirmed,
  };
}

export function validateFacultyLogistics(form, event, now = Date.now()) {
  if (!event) return "Choose an eligible faculty event.";
  if (!form.confirmed) return "Personally confirm your request.";
  if (!form.travel_required && form.accommodation === "none") return "Request travel or accommodation coordination.";
  if (form.travel_required) {
    const arrival = Date.parse(form.arrival_at);
    const departure = Date.parse(form.departure_at);
    if (!Number.isFinite(arrival) || !Number.isFinite(departure)) return "Choose valid arrival and departure dates/times.";
    if (departure <= arrival || arrival < now) return "Arrival must not be in the past and departure must follow arrival.";
    if (arrival >= Date.parse(event.ends_at) || departure <= Date.parse(event.starts_at)) return "Your stay must overlap the event.";
    if (!form.origin.trim() || !form.destination.trim()) return "Enter your origin and arrival destination.";
  }
  if (form.accommodation === "linked_reservation" && !form.hotel_reservation_id) return "Choose your own existing hotel reservation.";
  if (form.accommodation === "external" && form.request_notes.trim().length < 10) return "Describe external accommodation coordination in at least 10 characters.";
  return "";
}
