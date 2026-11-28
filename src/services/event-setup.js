export function toEventApiDate(value) {
  return value ? new Date(value).toISOString() : null;
}

export function draftSetupPayload(form, original) {
  const changes = {};
  if (form.venue_id !== (original.venue?.id || "")) changes.venue_id = form.venue_id || null;
  for (const field of ["registration_opens_at", "registration_closes_at"]) {
    if (form[field] !== form[`${field}_initial`]) changes[field] = toEventApiDate(form[field]);
  }
  return changes;
}

export function validateEventStep(form, step) {
  const errors = {};
  if (step === 0) {
    if (!form.name.trim()) errors.name = "Enter an event name.";
    if (form.name.trim().length > 200) errors.name = "Use no more than 200 characters.";
  }
  if (step === 1) {
    const start = Date.parse(form.starts_at);
    const end = Date.parse(form.ends_at);
    if (!Number.isFinite(start)) errors.starts_at = "Choose a valid start date and time.";
    if (!Number.isFinite(end)) errors.ends_at = "Choose a valid end date and time.";
    else if (Number.isFinite(start) && end <= start) errors.ends_at = "The event must end after it starts.";
    try {
      if (!form.timezone) throw new RangeError("Timezone is required");
      new Intl.DateTimeFormat("en", { timeZone: form.timezone }).format();
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      errors.timezone = "Enter a valid timezone, for example Asia/Karachi or UTC.";
    }
  }
  if (step === 2) {
    if (!/^[A-Z]{3}$/.test(form.currency)) errors.currency = "Enter a three-letter currency, for example PKR or USD.";
    if (form.capacity !== "" && (!/^\d+$/.test(String(form.capacity)) || Number(form.capacity) < 1 || Number(form.capacity) > 10000000)) {
      errors.capacity = "Enter a whole number between 1 and 10,000,000, or leave this blank.";
    }
    const start = Date.parse(form.starts_at);
    const open = Date.parse(form.registration_opens_at);
    const close = Date.parse(form.registration_closes_at);
    if (form.registration_opens_at && !Number.isFinite(open)) errors.registration_opens_at = "Choose a valid registration opening date.";
    else if (Number.isFinite(open) && open > start) errors.registration_opens_at = "Registration must open no later than the event starts.";
    if (form.registration_closes_at && !Number.isFinite(close)) errors.registration_closes_at = "Choose a valid registration closing date.";
    else if (Number.isFinite(close) && close > start) errors.registration_closes_at = "Registration must close no later than the event starts.";
    else if (Number.isFinite(open) && Number.isFinite(close) && close < open) errors.registration_closes_at = "Registration cannot close before it opens.";
  }
  return errors;
}
