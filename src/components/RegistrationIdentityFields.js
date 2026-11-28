"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

export const emptyRegistrationIdentity = { country_code: "", membership_number: "", identity_type: "", identity_number: "" };

export default function RegistrationIdentityFields({ value, onChange, disabled = false }) {
  const [countries, setCountries] = useState([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api.get("/registration-countries").then(({ data }) => {
      if (!active) return;
      const names = new Intl.DisplayNames(["en"], { type: "region" });
      setCountries(data.data.map((code) => ({ code, name: names.of(code) })).sort((a, b) => a.name.localeCompare(b.name)));
      setError("");
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [attempt]);
  return <fieldset disabled={disabled} className="mb-3"><legend className="h6">Country & optional identification</legend>
    {error && <p role="alert" className="alert alert-danger">{error}<button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Retry country list</button></p>}
    <label className="d-block mb-3">Country<select className="form-select mt-1" required disabled={!countries.length} value={value.country_code} onChange={(e) => onChange({ ...value, country_code: e.target.value })}><option value="">{error ? "Country list unavailable" : !countries.length ? "Loading countries..." : "Select your country"}</option>{countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}</select></label>
    <label className="d-block mb-3">Membership number (optional)<input className="form-control mt-1" maxLength={80} value={value.membership_number} onChange={(e) => onChange({ ...value, membership_number: e.target.value })} /></label>
    <label className="d-block mb-3">Identity document (optional)<select className="form-select mt-1" value={value.identity_type} onChange={(e) => onChange({ ...value, identity_type: e.target.value, identity_number: "" })}><option value="">Do not provide identity number</option><option value="cnic">CNIC</option><option value="passport">Passport</option></select></label>
    {value.identity_type && <label className="d-block mb-3">Identity number<input className="form-control mt-1" required autoComplete="off" maxLength={40} pattern={"[A-Za-z0-9 \\-]+"} value={value.identity_number} onChange={(e) => onChange({ ...value, identity_number: e.target.value })} /></label>}
    <p className="small text-secondary">Membership and CNIC/passport are optional. Identity numbers are encrypted in storage and excluded from badges, meal screens and ordinary registration lists. You and separately authorized identity reviewers can explicitly reveal them; access is audited.</p>
  </fieldset>;
}
