import { formatMinorMoney } from "@/services/money";

export default function RegistrationPricing({ category, timezone }) {
  const time = (value) => new Date(value).toLocaleString(undefined, { timeZone: timezone });
  return <div className="small text-secondary">
    <p className="mb-1">Current estimate: {formatMinorMoney(category.current_fee_minor, category.currency)} ({category.current_pricing_phase}). Normal fee: {formatMinorMoney(category.fee_minor, category.currency)}.</p>
    {category.early_ends_at && <p className="mb-1">Early fee: {formatMinorMoney(category.early_fee_minor, category.currency)} for submissions before {time(category.early_ends_at)} ({timezone}). At cutoff, normal pricing applies.</p>}
    {category.late_starts_at && <p className="mb-1">Late fee: {formatMinorMoney(category.late_fee_minor, category.currency)} from {time(category.late_starts_at)} ({timezone}), inclusive.</p>}
    <p className="mb-1">Estimate checked {time(category.quoted_at)} ({timezone}). The server saves the rate at actual submission; an invitation or this preview does not reserve a price. Existing submitted fees are not repriced.</p>
  </div>;
}
