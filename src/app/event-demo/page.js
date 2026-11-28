"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EventSiteHeader from "@/components/EventSiteHeader";
import { getPublicConference } from "@/services/conferences";
import { getApiError } from "@/services/auth";
import "@/app/home.css";
import "@/app/client-planning.css";
import "@/app/admin/workspace.css";

const steps = [
  {
    role: "Client", title: "Share event requirements",
    description: "Sign in and submit the event brief, including preferred dates, services, audience and optional budget.",
    href: "/client-requirement", action: "Client requirement form",
  },
  {
    role: "Client / Organizer", title: "Review and accept the quotation",
    description: "The organizing team reviews the brief and sends an itemized quotation. The client can accept, request changes or decline.",
    href: "/event-requests", action: "Requirements and quotations",
  },
  {
    role: "Organizer", title: "Create and publish the event",
    description: "After quotation acceptance, create a private event draft. Set the team, dates, venue, registration categories and fees, then publish when ready.",
    href: "/admin/conferences", action: "Manage events",
  },
  {
    role: "Organizer", title: "Prepare the program and event services",
    description: "Set up sessions and speakers. Hotels, catering, sponsors and exhibition facilities can be managed as needed.",
    href: "/admin/program", action: "Event program",
  },
  {
    role: "Delegate", title: "Apply for registration",
    description: "Open a published event, sign in, choose a category and submit the application with consent. Submission is not approval or a pass.",
    href: "/conferences", action: "Browse events",
  },
  {
    role: "Organizer / Finance", title: "Review registration and payment",
    description: "Approve or reject the application. When payment is required, the team independently verifies full payment; no online payment is collected here. Free or payment-optional registrations can receive a pass after approval.",
    href: "/admin/registrations", action: "Review registrations",
  },
  {
    role: "Delegate", title: "View and print the QR pass",
    description: "Once issued, the active pass appears in My registrations & passes. The delegate can open and print the private entry card.",
    href: "/my-registrations", action: "My registrations & passes",
  },
  {
    role: "Organizer / Gate staff", title: "Assign staff and record gate entry",
    description: "Set up gates and assign staff. At the event, staff use their assigned gate to scan the pass with a keyboard-style scanner or enter its code.",
    href: "/my-staff-assignments", action: "My event duties",
  },
  {
    role: "Session staff", title: "Record session entry and exit",
    description: "After gate entry, record session entry and exit. Completed attendance determines applicable session credits.",
    href: "/admin/session-attendance", action: "Session attendance",
  },
  {
    role: "Organizer / Delegate", title: "Issue and verify certificates",
    description: "After the event ends, review eligible delegates and record all pending session exits. Confirm issuance; the saved certificate locks that attendee's attendance records.",
    href: "/admin/certificates", action: "Issue certificates",
  },
  {
    role: "Organizer", title: "Review event reports",
    description: "Review registration, attendance and financial summaries. Recorded payments and outstanding balances remain distinct.",
    href: "/admin/reports", action: "Event reports",
  },
];

export default function EventDemoPage() {
  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getPublicConference("medconf-event-walkthrough")
      .then((result) => { if (active) { setEvent(result); setError(""); } })
      .catch((failure) => {
        if (active) setError(failure.response?.status === 404
          ? "The local walkthrough event is not available. You can still browse the steps below."
          : getApiError(failure));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return <div className="organization-home requirement-dashboard super-admin-workspace">
    <a className="home-skip-link" href="#walkthrough-content">Skip to process flow</a>
    <EventSiteHeader />
    <main className="container requirement-dashboard-content" id="walkthrough-content">
      <div className="super-admin-page-heading">
        <div>
          <p className="super-admin-breadcrumb">THE EVENT STORIES / PROCESS FLOW</p>
          <h1>From event idea to certificate</h1>
          <p>Follow the current workflow step by step. Some pages require sign-in and the appropriate permissions.</p>
        </div>
      </div>

      <section className="account-panel d-block mb-4">
        <h2>Local walkthrough event</h2>
        {loading ? <p role="status">Loading demo event...</p> : error ? <>
          <p role="alert">{error}</p>
          <button type="button" className="btn btn-outline-secondary" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Retry</button>
        </> : event && <>
          <p><strong>{event.name}</strong> · {new Date(event.starts_at).toLocaleString()} to {new Date(event.ends_at).toLocaleString()}</p>
          <p>This is an existing local demo event. Its dates and registration availability may have passed.</p>
          <Link href={`/conferences/${encodeURIComponent(event.slug)}`} className="btn btn-outline-secondary">Open demo event</Link>
        </>}
      </section>

      <div className="row g-4">
        <div className="col-lg-8">
          {steps.map((step, index) => <section className="account-panel d-block mb-3" key={step.title}>
            <p className="super-admin-breadcrumb">STEP {String(index + 1).padStart(2, "0")} · {step.role.toUpperCase()}</p>
            <h2>{step.title}</h2>
            <p>{step.description}</p>
            <Link className="btn btn-sm btn-outline-secondary" href={step.href}>{step.action}</Link>
          </section>)}
        </div>
        <aside className="col-lg-4">
          <section className="account-panel d-block mb-3">
            <h2>Other event workflows</h2>
            <p>Scientific submissions, publications, faculty, catering, sponsorship and exhibitions can be handled alongside the main flow.</p>
          </section>
          <section className="account-panel d-block">
            <h2>Important limits</h2>
            <p>Online payment gateways, camera or offline QR scanning, and independently verified accreditation are not provided by this workflow.</p>
          </section>
        </aside>
      </div>
    </main>
    <footer className="requirement-dashboard-footer container">The Event Stories · Process flow</footer>
  </div>;
}
