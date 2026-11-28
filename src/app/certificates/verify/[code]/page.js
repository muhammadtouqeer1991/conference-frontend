import { Suspense } from "react";
import CertificateVerificationClient from "./CertificateVerificationClient";

export default function CertificateVerificationPage() {
  return (
    <Suspense fallback={<main className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Verifying certificate...</p></main>}>
      <CertificateVerificationClient />
    </Suspense>
  );
}
