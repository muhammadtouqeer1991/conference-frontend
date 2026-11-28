"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import AppIcon from "@/components/AppIcon";
import CertificateDetails from "@/components/CertificateDetails";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getMyCertificates } from "@/services/certificates";

export default function MyCertificatesPage() {
  const router = useRouter();
  const [certificates, setCertificates] = useState([]);
  const [origin, setOrigin] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(() => getMyCertificates())
      .then((response) => {
        if (!active) return;
        setOrigin(window.location.origin);
        setCertificates(response.data);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <EventDashboardShell personal>
      <section className="workspace-content personal-tool-content">
        <span className="eyebrow">DELEGATE CREDENTIALS</span>
        <h1>My certificates</h1>
        <p className="text-secondary">Print and share your delegate, speaker, faculty or sponsor certificate verification links.</p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading your certificates...</p></div>
        ) : certificates.length === 0 ? (
          <div className="account-panel">
            <div className="admin-shortcut-icon"><AppIcon name="shield-halved" /></div>
            <div><h2>No certificates yet</h2><p>After you check in to a conference, its team can issue your participation certificate when the event ends.</p><Link className="btn btn-primary" href="/my-registrations">View conference passes</Link></div>
          </div>
        ) : (
          <div className="d-grid gap-4">
            {certificates.map((certificate) => {
              const verifyPath = `/certificates/verify/${certificate.verification_code}`;
              return (
                <article className="certificate-sheet" key={certificate.id}>
                  <div className="certificate-actions d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <span className={`role-tag ${certificate.status === "valid" ? "status-published" : "status-cancelled"}`}>{certificate.status}</span>
                    <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => window.print()} disabled={certificate.status !== "valid"}>Print certificate</button>
                  </div>
                  <div className="certificate-content">
                    <span className="eyebrow">MEDCONF · {(certificate.certificate_type || "participation").replaceAll("_", " ").toUpperCase()}</span>
                    <h2>{certificate.display_snapshot?.heading || "Certificate of Participation"}</h2>
                    <p className="text-secondary">This certificate recognizes that</p>
                    <p className="certificate-recipient">{certificate.recipient_name}</p>
                    <p className="text-secondary">participated in</p>
                    <h3>{certificate.conference_name}</h3>
                    <CertificateDetails snapshot={certificate.display_snapshot} revoked={certificate.status === "revoked"} />
                    <p className="text-secondary">Issued {new Date(certificate.issued_at).toLocaleDateString(undefined, { dateStyle: "long" })}</p>
                    <div className="certificate-footer">
                      <div><span className="small text-secondary">Certificate number</span><strong>{certificate.certificate_number}</strong></div>
                      <div className="certificate-qr"><QRCodeSVG value={`${origin}${verifyPath}`} size={84} level="M" marginSize={1} /><span>Scan to verify</span></div>
                    </div>
                  </div>
                  <div className="certificate-verification">
                    {certificate.status === "revoked" && <p className="text-danger mb-2">This certificate has been revoked{certificate.revocation_reason ? `: ${certificate.revocation_reason}` : "."}</p>}
                    <Link href={verifyPath}>Public verification</Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </EventDashboardShell>
  );
}
