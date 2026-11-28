export function registrationNextStep(registration) {
  if (registration.status === "submitted") return "Your application is awaiting review by the organizing team. Submission is not yet approval.";
  if (registration.status === "rejected") return "Your application was not approved. See the decision note below or contact the organizing team.";
  if (registration.status === "cancelled") return "You cancelled this application.";
  if (registration.status === "approved") {
    if (registration.invoice?.status === "refunded" || registration.invoice?.status === "void") {
      return "Check your invoice status and contact the organizing team about entry.";
    }
    if (registration.requires_payment === true && registration.invoice?.status === "open" && registration.fee_minor > 0) {
      return "Your application is approved. A pass requires the organizing team to independently verify full payment; contact them for payment arrangements.";
    }
    if (registration.requires_payment === false && registration.invoice?.status === "open") {
      return "Your application is approved. Payment is optional for entry, but the open invoice is not proof of payment. Check your passes for an active pass.";
    }
    return "Your application is approved. Check your passes for an active pass and your invoice for its payment status.";
  }
  return "Check your application status and contact the organizing team if you need help.";
}
