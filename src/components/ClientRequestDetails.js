import { eventServices, participantLabels, briefOptions, formatPlanningMoney, formatBudgetMoney } from "@/services/client-planning";

export function QuotationSummary({ quote }) {
  return <section className="planning-quote">
    <h3>Quotation version {quote.version} <small className="text-secondary">({quote.status})</small></h3>
    <p>Event: {new Date(quote.starts_at).toLocaleString(undefined, { timeZone: quote.timezone })} to {new Date(quote.ends_at).toLocaleString(undefined, { timeZone: quote.timezone })} ({quote.timezone})</p>
    <div className="table-responsive d-none d-md-block"><table className="table"><thead><tr><th>Service / cost</th><th>Quantity</th><th>Unit price</th><th>Total</th></tr></thead><tbody>
      {quote.items.map((item, index) => <tr key={index}><td>{item.description}</td><td>{item.quantity}</td><td>{formatPlanningMoney(item.unit_amount_minor, quote.currency)}</td><td>{formatPlanningMoney(item.total_minor, quote.currency)}</td></tr>)}
    </tbody></table></div>
    <div className="planning-quote-items d-md-none">
      {quote.items.map((item, index) => <div className="planning-quote-item" key={index}>
        <strong>{item.description}</strong>
        <dl><div><dt>Quantity</dt><dd>{item.quantity}</dd></div><div><dt>Unit price</dt><dd>{formatPlanningMoney(item.unit_amount_minor, quote.currency)}</dd></div><div><dt>Total</dt><dd>{formatPlanningMoney(item.total_minor, quote.currency)}</dd></div></dl>
      </div>)}
    </div>
    <p><strong>Total: {formatPlanningMoney(quote.total_minor, quote.currency)}</strong> / Advance agreed: {formatPlanningMoney(quote.advance_minor, quote.currency)}</p>
    <p className="planning-prewrap">{quote.terms}</p>
    <p className="small text-secondary">Valid until {new Date(quote.expires_at).toLocaleString()}. Acceptance agrees to the quotation; it is not proof of payment.</p>
    {quote.client_notes && <p className="planning-prewrap">Client response: {quote.client_notes}</p>}
  </section>;
}

export default function ClientRequestDetails({ request }) {
  return <section>
    <h2>{request.title}</h2><p><strong>{request.reference}</strong> - {request.status}</p>
    {request.client && <p>Client: {request.client.name} / {request.client.email}</p>}
    <dl className="planning-summary">
      <div><dt>Organization / contact</dt><dd>{request.organization?.name || request.organization_name} / {request.phone}</dd></div>
      <div><dt>Event type / attendees</dt><dd>{request.event_type_name || request.event_type} / {request.expected_attendees}</dd></div>
      <div><dt>Location</dt><dd>{request.city} / {request.preferred_venue || "Venue to be arranged"}</dd></div>
      <div><dt>Preferred dates</dt><dd>{request.preferred_starts_at ? `${new Date(request.preferred_starts_at).toLocaleString(undefined, { timeZone: request.timezone })} to ${new Date(request.preferred_ends_at).toLocaleString(undefined, { timeZone: request.timezone })} (${request.timezone})` : "Dates to be discussed"}</dd></div>
      <div><dt>Client budget range</dt><dd title={`${formatPlanningMoney(request.budget_min_minor, request.currency)} to ${formatPlanningMoney(request.budget_max_minor, request.currency)}`}>{formatBudgetMoney(request.budget_min_minor, request.currency)} to {formatBudgetMoney(request.budget_max_minor, request.currency)}</dd></div>
    </dl>
    <h3>Purpose</h3><p className="planning-prewrap">{request.purpose}</p>
    {request.client_brief && <section>
      <h3>Client requirement brief</h3>
      <p className="planning-prewrap">Target audience: {request.client_brief.target_audience}</p>
      <ul>{participantLabels.map(([key, label]) => <li key={key}>{label}: {request.client_brief.participants[key]}</li>)}</ul>
      <p>Registration fee: {request.client_brief.registration_fee}. Accommodation: {request.client_brief.accommodation ? "Yes" : "No"}.</p>
      {Object.entries(briefOptions).map(([key, options]) => <p key={key}><strong>{key.replaceAll("_", " ")}:</strong> {options.filter(([value]) => request.client_brief[key].includes(value)).map(([, label]) => label).join(", ") || "Not requested"}</p>)}
    </section>}
    <h3>Required services</h3><ul className="planning-requirements">{request.requirements.map((item) => <li key={item.service}><strong>{eventServices.find(([key]) => key === item.service)?.[1] || item.service}</strong><p className="planning-prewrap">{item.details}</p></li>)}</ul>
    {request.additional_notes && <p className="planning-prewrap">Additional requirements: {request.additional_notes}</p>}
    {request.review_notes && <p className="planning-prewrap">Event team notes: {request.review_notes}</p>}
    {request.conference && <p className="alert alert-info">Event setup: {request.conference.name} ({request.conference.status}). Your request did not publish an event automatically.</p>}
  </section>;
}
