"use client";

import { useState } from "react";
import { getApiError } from "@/services/auth";
import { deleteEventQuote, eventRequestAction } from "@/services/client-planning";
import { RequestActions } from "@/components/ManageClientRequests";
import { QuotationSummary } from "@/components/ClientRequestDetails";

export default function RequestReviewPanel({ request, onUpdate }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function deleteQuote(quoteId) {
    if (!window.confirm("Delete this quotation version? Accepted or declined quotations are protected.")) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const updated = await deleteEventQuote(request.id, quoteId);
      onUpdate(updated);
      setNotice("Quotation deleted.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }

  async function action(kind, payload) {
    if (kind === "quote" && !window.confirm("Send this quotation version to the client? They must explicitly approve it.")) return false;
    if (kind === "convert" && !window.confirm("Create one private draft event from this client's accepted quotation?")) return false;
    setSaving(true); setError(""); setNotice("");
    try {
      const updated = await eventRequestAction(request.id, kind, typeof payload === "function" ? payload() : payload);
      onUpdate(updated);
      setNotice(kind === "quote" ? "Quotation sent. The client can review it in My requirements & quotations." : kind === "convert" ? "Private draft event created. Complete event setup before publishing." : "Review notes saved and shared with the client.");
      return true;
    } catch (failure) { setError(failure.response ? getApiError(failure) : failure.message); return false; }
    finally { setSaving(false); }
  }

  return <section className="request-review-panel" aria-label="Review and quotation actions">
    <h3>Review & quotation</h3>
    <p className="text-secondary">Review the requirements, send a quotation, then wait for the client&apos;s decision. Acceptance does not record payment.</p>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}
    {request.quotes.map((quote) => <QuotationSummary key={quote.id} quote={quote} />)}
    <RequestActions request={request} saving={saving} onAction={action} onDeleteQuote={deleteQuote} includeFinance={false} />
  </section>;
}
