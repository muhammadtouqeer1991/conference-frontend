"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getConferencePass } from "@/services/registrations";
import { getApiError } from "@/services/auth";

export default function PassPage() {
  return <Suspense fallback={<main className="dashboard-loading">Loading entry card...</main>}><EntryCard /></Suspense>;
}

function EntryCard() {
  const { id } = useParams();
  const router = useRouter();
  const [pass, setPass] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getConferencePass(id)
      .then((result) => {
        if (active) setPass(result);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          router.replace(`/login?redirect=${encodeURIComponent(`/passes/${id}`)}`);
        } else {
          setError(getApiError(requestError));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [id, router]);

  const formatDate = (value) => new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: pass.conference.timezone || "UTC",
  }).format(new Date(value));

  return (
    <EventDashboardShell personal>
      <section className="workspace-content personal-tool-content entry-card-page">
        <div className="entry-card-actions mb-4">
          <Link href="/admin" className="btn btn-outline-secondary">My workspace</Link>
          <h1 className="mt-4">Print conference entry card</h1>
          <p className="text-secondary">One badge per sheet: 90 mm wide, at least 130 mm tall (height adapts to long details). Print at 100% / actual size with browser headers and footers disabled, or save as PDF. Keep the QR private.</p>
          {pass?.status === "active" && <button type="button" className="btn btn-primary" onClick={() => window.print()}>Print / Save PDF</button>}
        </div>
        {isLoading ? <p role="status">Loading entry card...</p> : error ? (
          <div className="alert alert-danger entry-card-actions" role="alert">{error}</div>
        ) : pass?.status !== "active" ? (
          <div className="alert alert-danger entry-card-actions" role="alert">This pass is revoked and cannot be printed for entry.</div>
        ) : (
          <article className="entry-badge" aria-label="Printable attendee entry card">
            <header><strong>MedConf</strong><span>{pass.type_label} ENTRY PASS</span></header>
            <h2>{pass.conference.name}</h2>
            <p className="entry-badge-organizer">Organized by {pass.conference.organization_name}</p>
            <h3>{pass.attendee_name}</h3>
            <p className="entry-badge-category">{pass.category}</p>
            <div className="entry-badge-qr"><QRCodeSVG value={pass.qr_token} size={170} level="M" marginSize={4} /><span>Scan at your assigned event gate</span></div>
            <p className="entry-badge-reference">{pass.registration_number}</p>
            <p className="small">QR version {pass.qr_version}</p>
            <div className="entry-badge-details">
              <p>{formatDate(pass.conference.starts_at)}</p>
              <p>Until {formatDate(pass.conference.ends_at)}</p>
              {pass.conference.venue && <p>{pass.conference.venue}</p>}
              <p>{pass.conference.timezone}</p>
            </div>
            <footer>{pass.checked_in_at ? "Already checked in - duplicate entry is blocked" : "Present this card with identification. One-time event entry."}</footer>
          </article>
        )}
      </section>
    </EventDashboardShell>
  );
}
