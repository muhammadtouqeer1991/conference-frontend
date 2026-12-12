"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getApiError, signIn, verifyTwoFactor } from "@/services/auth";
import { signInDestination } from "@/services/auth-navigation";
import AppIcon from "@/components/AppIcon";
import EventAuthLayout from "@/components/EventAuthLayout";

export default function LoginPage() {
  const router = useRouter();
  const [values, setValues] = useState({ email: "", password: "", remember: true });
  const [challenge, setChallenge] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      let user = null;
      if (challenge) {
        user = await verifyTwoFactor(code.trim());
      } else {
        const result = await signIn(values);
        if (result.two_factor_required) {
          setChallenge(true);
          setValues((current) => ({ ...current, password: "" }));
          return;
        }
        user = result.data;
      }
      const redirectTo = new URLSearchParams(window.location.search).get("redirect");
      router.replace(signInDestination(redirectTo, user));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <EventAuthLayout mode="login">
        <span className="eyebrow">{challenge ? "TWO-FACTOR VERIFICATION" : "WELCOME BACK"}</span>
        <h1 id="auth-title">{challenge ? "Verify your sign-in" : "Sign in to your dashboard"}</h1>
        <p className="auth-intro">{challenge ? "Enter the 6-digit code from your authenticator app, or use one unused recovery code." : "Access your conferences, registrations, and event tools."}</p>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          {!challenge && <><div className="mb-3">
            <label className="form-label" htmlFor="email">Email address</label>
            <input
              className="form-control form-control-lg"
              id="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={(event) => setValues({ ...values, email: event.target.value })}
            />
          </div>
          <div className="mb-2">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              className="form-control form-control-lg"
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={values.password}
              onChange={(event) => setValues({ ...values, password: event.target.value })}
            />
          </div>
          <div className="d-flex align-items-center justify-content-between mb-4">
            <label className="form-check-label d-flex align-items-center gap-2">
              <input
                className="form-check-input mt-0"
                type="checkbox"
                checked={values.remember}
                onChange={(event) => setValues({ ...values, remember: event.target.checked })}
              />
              Remember me
            </label>
            <Link href="/forgot-password">Forgot password?</Link>
          </div>
          </>}
          {challenge && <div className="mb-4">
            <label className="form-label" htmlFor="two-factor-code">Authenticator or recovery code</label>
            <input className="form-control form-control-lg" id="two-factor-code" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={64} value={code} onChange={(event) => setCode(event.target.value)} />
          </div>}
          <button className="btn btn-primary btn-lg w-100" type="submit" disabled={isSubmitting}>
            {isSubmitting ? (challenge ? "Verifying..." : "Signing in...") : (challenge ? "Verify and sign in" : "Sign in")}
          </button>
        </form>

        {challenge && <p className="small text-secondary mt-3">The verification challenge expires after five minutes. Passwords and recovery codes are never stored in the browser.</p>}
        <p className="auth-switch">New to The Event Stories? <Link href="/register">Create an account</Link></p>
        <Link className="back-link" href="/"><AppIcon name="arrow-left" className="me-2" />Back to home</Link>
    </EventAuthLayout>
  );
}
