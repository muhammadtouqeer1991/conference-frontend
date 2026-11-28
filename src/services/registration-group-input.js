export function parseGroupEmails(text) {
  return text.split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean);
}

export function isGroupRegistrationOpen(event, now = Date.now()) {
  return event.status === "published" && Date.parse(event.starts_at) > now
    && (!event.registration_opens_at || Date.parse(event.registration_opens_at) <= now)
    && (!event.registration_closes_at || Date.parse(event.registration_closes_at) >= now);
}
