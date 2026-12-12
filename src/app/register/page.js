"use client";

import Link from "next/link";
import { useState } from "react";
import { getApiError, register } from "@/services/auth";
import { signInDestination } from "@/services/auth-navigation";
import EventAuthLayout from "@/components/EventAuthLayout";

export default function RegisterPage() {
  const [values, setValues] = useState({ name: "", email: "", password: "", password_confirmation: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [loginPath, setLoginPath] = useState("/login");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await register(values);
      const redirectTo = new URLSearchParams(window.location.search).get("redirect");
      setLoginPath(`/login?redirect=${encodeURIComponent(signInDestination(redirectTo))}`);
      setRegistered(true);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <EventAuthLayout mode="register">
        {registered ? (
          <>
            <span className="eyebrow">ACCOUNT CREATED</span>
            <h1 id="auth-title">You’re ready to sign in</h1>
            <p className="auth-intro">Your account is ready for this company domain. Sign in to view company events and registrations. A confirmation email and Super Admin queue entry are created for company signup.</p>
            <Link className="btn btn-primary btn-lg w-100" href={loginPath}>Continue to sign in</Link>
          </>
        ) : (
          <>
        <span className="eyebrow">ACCOUNT</span>
        <h1 id="auth-title">Create your account</h1>
        <p className="auth-intro">Create a normal account first, then submit event, registration or speaker applications. Speaker access is granted only after approval.</p>
        <div className="form-flow-note mb-4">Company admin accounts are created as normal users first, then assigned to a company by the platform Super Admin. Public signup cannot grant admin permissions.</div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label" htmlFor="name">Full name</label>
            <input className="form-control form-control-lg" id="name" autoComplete="name" required maxLength={150} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="email">Email address</label>
            <input className="form-control form-control-lg" id="email" type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="password">Password</label>
            <input className="form-control form-control-lg" id="password" type="password" autoComplete="new-password" minLength={8} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />
          </div>
          <div className="mb-4">
            <label className="form-label" htmlFor="password_confirmation">Confirm password</label>
            <input className="form-control form-control-lg" id="password_confirmation" type="password" autoComplete="new-password" minLength={8} required value={values.password_confirmation} onChange={(event) => setValues({ ...values, password_confirmation: event.target.value })} />
          </div>
          <button className="btn btn-primary btn-lg w-100" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create account"}
          </button>
        </form>
        <p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p>
          </>
        )}
    </EventAuthLayout>
  );
}
