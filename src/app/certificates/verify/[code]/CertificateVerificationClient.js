"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import CertificateDetails from "@/components/CertificateDetails";
import EventSiteHeader from "@/components/EventSiteHeader";
import { getApiError } from "@/services/auth";
import { verifyCertificate } from "@/services/certificates";
import "@/app/home.css";
import "@/app/conferences/public-events.css";

export default function CertificateVerificationClient() {
  const { code } = useParams();
  const [certificate, setCertificate] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!code) return undefined;
    let active = true;
    verifyCertificate(code)
      .then((result) => {
        if (active) setCertificate(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.status === 404
          ? "This certificate could not be verified."
          : getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div className="organization-home public-events">
      <a className="home-skip-link" href="#verification-content">Skip to certificate verification</a>
      <EventSiteHeader />
      <main id="verification-content" className="workspace-content public-events-content container">
        <span className="eyebrow">CREDENTIAL VERIFICATION</span>
        <h1>Certificate verification</h1>
        <p><Link href="/conferences">Browse conferences</Link></p>
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Verifying certificate...</p></div>
        ) : error ? (
          <div className="alert alert-danger" role="alert">{error}</div>
        ) : certificate && (
          <article className="account-panel d-block mt-4">
            <span className={`role-tag ${certificate.status === "valid" ? "status-published" : "status-cancelled"}`}>
              {certificate.status === "valid" ? "Valid certificate" : "Revoked certificate"}
            </span>
            {certificate.display_snapshot && <h2 className="h4 mt-3">{certificate.display_snapshot.heading}</h2>}
            <h2 className="mt-3">{certificate.recipient_name}</h2>
            <p className="text-secondary mb-1">Certificate {certificate.certificate_number}</p>
            <h3 className="h5 mt-3">{certificate.conference_name}</h3>
            <CertificateDetails snapshot={certificate.display_snapshot} revoked={certificate.status === "revoked"} />
            {!certificate.display_snapshot && certificate.conference?.starts_at && <p className="text-secondary">Conference dates: {new Date(certificate.conference.starts_at).toLocaleDateString()} – {new Date(certificate.conference.ends_at).toLocaleDateString()}</p>}
            <p className="text-secondary mb-0">Issued {new Date(certificate.issued_at).toLocaleString()}</p>
            {certificate.revoked_at && <div className="alert alert-danger mt-3 mb-0">This certificate was revoked on {new Date(certificate.revoked_at).toLocaleString()}.</div>}
          </article>
        )}
      </main>
    </div>
  );
}
