import { toEventApiDate } from "./event-setup.js";

export function pricingPayload(form) {
  const minor = (value) => {
    if (!/^\d+(\.\d{1,2})?$/.test(String(value))) throw new Error("Enter a non-negative fee with at most two decimal places.");
    const [whole, fraction = ""] = String(value).split(".");
    const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (!Number.isSafeInteger(amount) || amount > 999999999999) throw new Error("Fee exceeds the supported limit.");
    return amount;
  };
  const result = { fee_minor: minor(form.fee) };
  for (const [phase, cutoff] of [["early", "early_ends_at"], ["late", "late_starts_at"]]) {
    const enabled = form[`${phase}_enabled`];
    if (enabled && !Number.isFinite(Date.parse(form[cutoff]))) throw new Error(`Choose a valid ${phase} pricing cutoff.`);
    result[`${phase}_fee_minor`] = enabled ? minor(form[`${phase}_fee`]) : null;
    const original = form[`${cutoff}_original`];
    result[cutoff] = enabled
      ? original && Date.parse(form[cutoff]) === Date.parse(original) ? original : toEventApiDate(form[cutoff])
      : null;
  }
  if (result.early_ends_at && result.late_starts_at && Date.parse(result.early_ends_at) >= Date.parse(result.late_starts_at)) {
    throw new Error("Late pricing must start strictly after the early cutoff.");
  }
  return result;
}

export function pricingLocalTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 23);
}
