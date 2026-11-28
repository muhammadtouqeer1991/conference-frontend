export function registrationUnavailableReason(conference, categories, now) {
  if (conference.status !== "published") return "Registration is unavailable because this event is not published.";
  if (now >= new Date(conference.starts_at).getTime()) return "Online registration is closed because this event has started.";
  if (conference.registration_opens_at && now < new Date(conference.registration_opens_at).getTime()) return "Registration has not opened yet. Please check the opening date below.";
  if (conference.registration_closes_at && now > new Date(conference.registration_closes_at).getTime()) return "The registration deadline has passed.";
  if (!categories.some((category) => category.is_active !== false && category.available !== false)) return "No registration categories are currently available. Please contact the organizing team.";
  return "";
}
