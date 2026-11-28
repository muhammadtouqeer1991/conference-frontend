"use client";

import { useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

export default function AbstractPublicationConsent({ abstract, onUpdated }) {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const consented = Boolean(abstract.publication_consented_at);
  async function save(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await api.post(`/abstract-submissions/${encodeURIComponent(abstract.id)}/publication-consent`, { consented: !consented, confirmed });
      onUpdated(response.data.data); setConfirmed(false);
      setNotice(consented ? "Consent withdrawn. Affected drafts/releases revoked; previously downloaded copies cannot be recalled." : "Publication consent saved. This does not automatically publish your abstract.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  return <section className="border-top pt-3 mt-3">
    <h3 className="h6">Public abstract publication consent</h3>
    <p className="small">Current state: {consented ? `consented ${new Date(abstract.publication_consented_at).toLocaleString()}` : "private / no publication consent"}. Organizer release may include your abstract reference, title, full abstract text, presenting-author name, study type and keywords in publicly downloadable books. It excludes private PDFs, account/contact details and reviews. Do not consent to patient-identifying or confidential text. Withdrawal blocks future downloads of affected books, not copies already downloaded.</p>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {(consented || abstract.publication_consent_open) && <form onSubmit={save}>
      <label className="d-flex gap-2 mb-2"><input type="checkbox" required disabled={busy} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />{consented ? "I confirm withdrawal of public abstract publication consent." : "I own the rights to this text and explicitly consent to public publication of the listed abstract fields."}</label>
      <button className="btn btn-outline-primary btn-sm" disabled={busy || !confirmed}>{consented ? "Withdraw publication consent" : "Consent to abstract publication"}</button>
    </form>}
  </section>;
}
