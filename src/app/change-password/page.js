"use client";

import Link from "next/link";
import { useState } from "react";
import EventAuthLayout from "@/components/EventAuthLayout";
import { api, initializeCsrfCookie } from "@/services/api";
import { getApiError } from "@/services/auth";

export default function ChangePasswordPage() {
  const [values, setValues] = useState({ current_password: "", password: "", password_confirmation: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await initializeCsrfCookie();
      const response = await api.put("/auth/password", values);
      setValues({ current_password: "", password: "", password_confirmation: "" });
      setNotice(response.data.message);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  return <EventAuthLayout mode="password">
    <span className="eyebrow">YOUR ACCOUNT</span><h1 id="auth-title">Change password</h1>
    <p className="auth-intro">Confirm your current password, then choose a new one.</p>
    {error && <p className="alert alert-danger" role="alert">{error}</p>}
    {notice && <p className="alert alert-success" role="status">{notice}</p>}
    <form onSubmit={submit}>
      {[["current_password", "Current password", "current-password"], ["password", "New password", "new-password"], ["password_confirmation", "Confirm new password", "new-password"]].map(([key, label, autocomplete]) => <div className="mb-3" key={key}>
        <label className="form-label" htmlFor={key}>{label}</label>
        <input id={key} type="password" className="form-control" autoComplete={autocomplete} required minLength={key === "current_password" ? undefined : 8} disabled={busy} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
      </div>)}
      <button className="btn btn-primary w-100" disabled={busy}>{busy ? "Updating..." : "Update password"}</button>
    </form><Link className="back-link" href="/admin">Back to dashboard</Link>
  </EventAuthLayout>;
}
