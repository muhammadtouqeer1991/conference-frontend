"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, initializeCsrfCookie } from "@/services/api";
import { getApiError } from "@/services/auth";
import AppIcon from "@/components/AppIcon";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [values, setValues] = useState({
    email: searchParams.get("email") || "",
    token: searchParams.get("token") || "",
    password: "",
    password_confirmation: "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setIsSubmitting(true);

    try {
      await initializeCsrfCookie();
      const response = await api.post("/auth/reset-password", values);
      setMessage(response.data.message);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <Link className="navbar-brand d-inline-flex align-items-center gap-2 mb-4" href="/">
        <span className="brand-mark"><AppIcon name="heart-pulse" /></span>
        <span>MedConf<span className="brand-dot">.</span></span>
      </Link>
      <span className="eyebrow">ACCOUNT RECOVERY</span>
      <h1>Choose a new password</h1>
      {message ? (
        <>
          <div className="alert alert-success" role="status">{message}</div>
          <Link className="btn btn-primary btn-lg w-100" href="/login">Continue to sign in</Link>
        </>
      ) : (
        <>
          <p className="auth-intro">Set a new password for your MedConf account.</p>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label" htmlFor="email">Email address</label>
              <input className="form-control form-control-lg" id="email" type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="password">New password</label>
              <input className="form-control form-control-lg" id="password" type="password" autoComplete="new-password" minLength={8} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />
            </div>
            <div className="mb-4">
              <label className="form-label" htmlFor="password_confirmation">Confirm new password</label>
              <input className="form-control form-control-lg" id="password_confirmation" type="password" autoComplete="new-password" minLength={8} required value={values.password_confirmation} onChange={(event) => setValues({ ...values, password_confirmation: event.target.value })} />
            </div>
            <input type="hidden" name="token" value={values.token} />
            <button className="btn btn-primary btn-lg w-100" type="submit" disabled={isSubmitting || !values.token}>
              {isSubmitting ? "Updating password..." : "Update password"}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="auth-page">
      <Suspense fallback={<div className="auth-card">Loading password reset...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
