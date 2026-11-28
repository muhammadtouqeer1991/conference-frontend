export const eventServices = [
  ["venue", "Venue & halls", "City, seating layout, hall count and accessibility"],
  ["catering", "Catering", "Meals, tea breaks, guest count and dietary requirements"],
  ["hotels", "Hotels & rooms", "Room count, nights and accommodation preferences"],
  ["program", "Sessions & workshops", "Topics, tracks, session count and schedule"],
  ["speakers", "Speakers", "Speaker count, invitations, travel and accommodation"],
  ["registration", "Registration & QR entry", "Delegate categories, fees and gate entry requirements"],
  ["badges", "Badges & printing", "Badge count, lanyards, design and printed materials"],
  ["certificates", "Certificates & credits", "Certificate requirements and any requested accreditation"],
  ["exhibitions", "Sponsors & exhibition stalls", "Packages, booth count, sizes and power needs"],
  ["equipment", "Equipment", "Sound, screens, projectors, internet and recording"],
  ["branding", "Branding & decoration", "Stage, signage, banners and design requirements"],
  ["staff", "Staff & volunteers", "Registration desk, gates, technical and support staff"],
  ["transportation", "Transportation requirements", "Airport transfers, routes, vehicles and passenger counts"],
  ["sponsorship", "Sponsorship management", "Sponsor outreach, packages and responsibilities"],
  ["website", "Mobile app / website requirement", "Event website, mobile app and required features"],
  ["reporting", "Reporting & analytics", "Reports, attendance metrics and requested analytics"],
  ["photography", "Photography & videography", "Coverage, deliverables and recording permissions"],
];

export const MAX_CLIENT_BUDGET = 1000000000000;
export const budgetStops = [0, 1000, 100000, 1000000, 10000000, 100000000, 1000000000, 10000000000, 100000000000, MAX_CLIENT_BUDGET];
export const BUDGET_SLIDER_MAX = (budgetStops.length - 1) * 1000;

export function budgetToPosition(amount) {
  if (amount <= 0) return 0;
  if (amount >= MAX_CLIENT_BUDGET) return BUDGET_SLIDER_MAX;
  const index = budgetStops.findIndex((stop) => stop >= amount) - 1;
  return (index + (amount - budgetStops[index]) / (budgetStops[index + 1] - budgetStops[index])) * 1000;
}

export function positionToBudget(position) {
  if (position <= 0) return 0;
  if (position >= BUDGET_SLIDER_MAX) return MAX_CLIENT_BUDGET;
  const index = Math.floor(position / 1000);
  return Math.round((budgetStops[index] + (budgetStops[index + 1] - budgetStops[index]) * (position / 1000 - index)) * 100) / 100;
}

export function formatBudgetMoney(amount, currency) {
  if (amount === null || amount === undefined) return "Not specified";
  if (currency !== "PKR") return formatPlanningMoney(amount, currency);
  const value = amount / 100;
  const units = [[MAX_CLIENT_BUDGET, "trillion"], [100000000000, "kharab"], [1000000000, "arab"], [10000000, "crore"], [100000, "lakh"]];
  const unit = units.find(([size]) => value >= size);
  return `PKR ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(unit ? value / unit[0] : value)}${unit ? ` ${unit[1]}` : ""}`;
}
export const participantLabels = [
  ["local_delegates", "Local delegates"], ["international_delegates", "International delegates"],
  ["speakers", "Speakers"], ["vip_guests", "VIP guests"],
];
export const briefOptions = {
  registration_options: [["online", "Online registration"], ["on_site", "On-site registration"], ["company_sponsors", "Company / Sponsors"]],
  audio_visual: [["led_screens", "LED screens"], ["sound_system", "Sound system"], ["live_streaming", "Live streaming"], ["recording", "Recording"]],
  branding: [["stage_backdrop", "Stage backdrop"], ["standees", "Standees"], ["digital_marketing", "Digital marketing"], ["social_media", "Social media coverage"]],
};

export function requirementsFromForm(form) {
  const requirements = form.requirements.map((item) => ({ ...item }));
  if (form.client_brief) {
    for (const [key, service] of [["registration_options", "registration"], ["audio_visual", "equipment"], ["branding", "branding"]]) {
      const selections = briefOptions[key].filter(([value]) => form.client_brief[key].includes(value)).map(([, label]) => label);
      if (!selections.length) continue;
      const existing = requirements.find((item) => item.service === service);
      if (existing) existing.details = `${selections.join(", ")}. ${existing.details}`;
      else requirements.push({ service, details: selections.join(", ") });
    }
  }
  return requirements;
}

function parseMoney(value, optional, maximum) {
  if (optional && (value === "" || value === null || value === undefined)) return null;
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(String(value))) throw new Error("Enter an amount with at most two decimal places.");
  const [whole, fraction = ""] = String(value).split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount > maximum * 100) throw new Error(`Amount cannot exceed ${maximum.toLocaleString("en-US")}.00.`);
  return amount;
}

export function moneyToMinor(value, optional = false) {
  return parseMoney(value, optional, 1000000000);
}

export function budgetRange(minimum, maximum) {
  const budget_min_minor = parseMoney(minimum, true, MAX_CLIENT_BUDGET);
  const budget_max_minor = parseMoney(maximum, true, MAX_CLIENT_BUDGET);
  if (budget_min_minor !== null && budget_max_minor !== null && budget_max_minor < budget_min_minor) {
    throw new Error("Maximum budget cannot be less than minimum budget.");
  }
  return { budget_min_minor, budget_max_minor };
}

export function formatPlanningMoney(amount, currency) {
  return amount === null || amount === undefined ? "Not specified" : new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
}

export function localDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function requestPayload(form) {
  const { budget_min, budget_max, ...rest } = form;
  return { ...rest, organization_id: form.organization_id || null, expected_attendees: Number(form.expected_attendees),
    requirements: requirementsFromForm(form),
    ...(form.client_brief ? { client_brief: { ...form.client_brief,
      participants: Object.fromEntries(Object.entries(form.client_brief.participants).map(([key, value]) => [key, Number(value)])),
    } } : {}),
    ...budgetRange(budget_min, budget_max),
    preferred_starts_at: form.preferred_starts_at ? new Date(form.preferred_starts_at).toISOString() : null,
    preferred_ends_at: form.preferred_ends_at ? new Date(form.preferred_ends_at).toISOString() : null };
}

export function quotePayload(form, currency) {
  const startsAt = new Date(form.starts_at);
  const endsAt = new Date(form.ends_at);
  const expiresAt = new Date(form.expires_at);
  if ([startsAt, endsAt, expiresAt].some((date) => !Number.isFinite(date.getTime()))) {
    throw new Error("Enter valid event and quotation dates.");
  }
  if (endsAt <= startsAt) throw new Error("Event end must be after the event start.");
  if (expiresAt >= startsAt) throw new Error("Quotation valid until must be before the event starts.");
  return { currency, items: form.items.map((item) => ({
    description: item.description, quantity: Number(item.quantity), unit_amount_minor: moneyToMinor(item.unit_amount),
  })), advance_minor: moneyToMinor(form.advance), terms: form.terms,
  starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(),
  timezone: form.timezone, expires_at: expiresAt.toISOString() };
}
