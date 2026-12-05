"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { getApiError } from "@/services/auth";
import { getMyPasses, getMyRegistrations } from "@/services/registrations";
import { formatMinorMoney } from "@/services/money";

function paymentState(registration) {
  if (!registration || registration.status !== "approved") return "";
  if (registration.fee_minor === 0 || registration.invoice?.status === "paid" || registration.requires_payment === false) return "complete";
  if (registration.invoice?.status === "open") return "waiting";
  return "";
}

export default function AttendeeDashboard({ user }) {
  const [registration, setRegistration] = useState(null);
  const [pass, setPass] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getMyRegistrations(), getMyPasses()])
      .then(([registrationResponse, passResponse]) => {
        if (!active) return;
        const latest = registrationResponse.data[0] || null;
        const matchingPass = latest
          ? passResponse.data.find((item) => item.conference.id === latest.conference.id)
          : passResponse.data[0];
        setRegistration(latest);
        setPass(matchingPass || null);
        setError("");
      })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  const applied = Boolean(registration);
  const approved = registration?.status === "approved";
  const submitted = registration?.status === "submitted";
  const payment = paymentState(registration);
  const passActive = pass?.status === "active";
  const checkedIn = Boolean(pass?.checked_in_at);
  const eventPath = registration?.conference?.slug
    ? `/conferences/${encodeURIComponent(registration.conference.slug)}`
    : "/conferences";

  const steps = [
    {
      number: "01",
      title: "Find your event",
      detail: "Open event dates, venue and published sessions.",
      state: applied ? "complete" : "current",
      href: applied ? eventPath : "/conferences",
      action: applied ? "Open event details" : "Browse conferences",
      icon: "calendar-days",
    },
    {
      number: "02",
      title: registration ? "Registration submitted" : "Submit registration",
      detail: registration
        ? `${registration.category?.name || "Delegate"} · ${registration.registration_number}`
        : "Choose a category and submit your details.",
      state: approved ? "complete" : submitted ? "waiting" : applied ? "review" : "",
      href: applied ? "/my-registrations" : "/conferences",
      action: applied ? "View application" : "Choose an event",
      icon: "user-doctor",
    },
    {
      number: "03",
      title: registration?.status === "approved" ? "Approval & payment" : "Organizer approval",
      detail: approved
        ? payment === "complete"
          ? "Approved and payment cleared."
          : "Approved. Payment verification may still be required."
        : "Waiting for the organizing team.",
      state: payment === "complete" ? "complete" : approved ? "waiting" : "",
      href: "/my-registrations",
      action: approved && payment === "waiting" ? "Check payment status" : "View approval status",
      icon: "lock",
    },
    {
      number: "04",
      title: "Receive your QR pass",
      detail: passActive ? `${pass.type_label || "Entry pass"} · ${pass.checked_in_at ? "Checked in" : "Ready for entry"}` : "Available after approval and clearance.",
      state: passActive ? "complete" : approved && payment === "complete" ? "waiting" : "",
      href: passActive ? `/passes/${encodeURIComponent(pass.id)}` : "/my-registrations",
      action: passActive ? "Open digital pass" : "Check my pass",
      icon: "qrcode",
    },
    {
      number: "05",
      title: "Check your schedule",
      detail: "View session timings, halls and speakers.",
      state: passActive ? "current" : "",
      href: "/my-schedule",
      action: "Open My schedule",
      icon: "calendar-check",
    },
    {
      number: "06",
      title: "Attend, eat & explore",
      detail: "Use your pass for gate, sessions and eligible meals.",
      state: checkedIn ? "current" : "",
      href: "/my-meals",
      action: "View my meals",
      icon: "utensils",
    },
    {
      number: "07",
      title: "Receive your certificate",
      detail: "Available after completed event attendance.",
      state: "",
      href: "/my-certificates",
      action: "View certificates",
      icon: "shield-halved",
    },
  ];

  return (
    <div className="attendee-dashboard">
      <div className="attendee-dashboard-heading">
        <div><p className="super-admin-breadcrumb">My workspace <span>/</span> Dashboard</p><h1>Welcome, {user.name}</h1><p>Follow one event from registration to certificate.</p></div>
        <Link className="btn btn-primary" href={passActive ? `/passes/${encodeURIComponent(pass.id)}` : eventPath}>{passActive ? "Open my QR pass" : "Find an event"} <AppIcon name="arrow-right" /></Link>
      </div>
      <section className="attendee-status-cards" aria-label="Dashboard explanation">
        <article><span><AppIcon name="calendar-days" /></span><div><small>1. Choose</small><strong>Find an event</strong><p>View dates and register.</p></div></article>
        <article><span><AppIcon name="user-doctor" /></span><div><small>2. Apply</small><strong>Submit details</strong><p>Wait for organizer review.</p></div></article>
        <article><span><AppIcon name="qrcode" /></span><div><small>3. Attend</small><strong>Use your QR pass</strong><p>Check in and open sessions.</p></div></article>
        <article><span><AppIcon name="shield-halved" /></span><div><small>4. Finish</small><strong>Get certificates</strong><p>After completed attendance.</p></div></article>
      </section>

      {registration && <section className="account-panel attendee-current-event">
        <div><span className="role-tag">{registration.status}</span><p className="eyebrow mt-3">MY CURRENT EVENT</p><h2>{registration.conference.name}</h2><p>{registration.conference.starts_at ? new Date(registration.conference.starts_at).toLocaleString() : "Event date to be announced"}</p><p className="mb-0"><strong>Next:</strong> {passActive ? checkedIn ? "Use My schedule and meal entitlements during the event." : "Open your pass, review the schedule and check eligible meals." : approved ? payment === "waiting" ? "Arrange and verify your payment, then check for your QR pass." : "Check your registration and QR pass." : "Wait for organizer review."}</p></div>
        <Link className="btn btn-outline-secondary" href="/my-registrations">Open registration</Link>
      </section>}

      {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" onClick={() => { setLoading(true); setError(""); setAttempt((value) => value + 1); }}>Try again</button></div>}
      {loading ? <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading your conference journey...</p></div> : <section className="attendee-journey" aria-labelledby="attendee-journey-title">
        <div className="attendee-journey-heading"><div><span className="eyebrow">MY NEXT STEP</span><h2 id="attendee-journey-title">{registration ? "My conference journey" : "Start with an event"}</h2></div><Link href="/my-registrations">View registrations <AppIcon name="arrow-right" /></Link></div>
        <ol>{steps.map((step) => <li className={`attendee-step attendee-step-${step.state || "pending"}`} key={step.number}>
          <span className="attendee-step-number">{step.state === "complete" ? <AppIcon name="calendar-check" /> : step.number}</span>
          <div className="attendee-step-icon"><AppIcon name={step.icon} /></div>
          <div className="attendee-step-copy"><span className="attendee-step-state">{step.state === "complete" ? "Completed" : step.state === "waiting" ? "Action / review pending" : step.state === "current" ? "Your next step" : "Upcoming"}</span><h3>{step.title}</h3><p>{step.detail}</p><Link href={step.href}>{step.action} <AppIcon name="arrow-right" /></Link></div>
        </li>)}</ol>
      </section>}

    </div>
  );
}
