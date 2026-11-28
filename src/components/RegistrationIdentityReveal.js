"use client";

import { useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

export default function RegistrationIdentityReveal({ registration }) {
  const [identity, setIdentity] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!registration.identity_present) return null;
  async function reveal() {
    setBusy(true); setError("");
    try {
      const response = await api.post(`/registrations/${encodeURIComponent(registration.id)}/identity`);
      setIdentity(response.data.data);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  return <div className="mt-2"><p className="small mb-1">Private {registration.identity_type?.toUpperCase()} recorded.</p>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}
    {identity ? <><p className="small">{identity.identity_number}</p><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setIdentity(null)}>Hide identity</button></> : <button className="btn btn-sm btn-outline-secondary" type="button" disabled={busy} onClick={reveal}>Reveal identity (audited)</button>}
  </div>;
}
