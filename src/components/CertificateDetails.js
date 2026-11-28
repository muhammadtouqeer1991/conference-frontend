import { formatCredits } from "@/services/certificate-input";

export default function CertificateDetails({ snapshot, revoked = false }) {
  if (!snapshot) return null;
  return <>
    <p style={{ whiteSpace: "pre-wrap" }}>{snapshot.body}</p>
    {snapshot.starts_at && <p className="small text-secondary">Event dates: {new Date(snapshot.starts_at).toLocaleDateString(undefined, { timeZone: snapshot.timezone })} – {new Date(snapshot.ends_at).toLocaleDateString(undefined, { timeZone: snapshot.timezone })}</p>}
    {snapshot.credits && <section className="border-top border-bottom py-3 my-3">
      <strong>{revoked ? "Revoked award: " : ""}{formatCredits(snapshot.credits.hundredths)} {snapshot.credits.type} credits</strong>
      <p className="small mb-1">Accrediting body: {snapshot.credits.accrediting_body}</p><p className="small mb-0">Approval reference: {snapshot.credits.accreditation_reference}</p>
      <p className="small text-secondary mb-0">Accreditation details supplied by the event organizer; not independently verified by MedConf.</p>
    </section>}
    {snapshot.proposed_title && <p>Approved presentation: {snapshot.proposed_title}</p>}
    {snapshot.sessions?.length > 0 && <p>Published sessions: {snapshot.sessions.join(", ")}</p>}
    {snapshot.session_title && <p>Accepted faculty session: {snapshot.session_title}</p>}
    {snapshot.company_name && <p>Sponsor organization: {snapshot.company_name}</p>}
    {snapshot.package_name && <p>Sponsor package: {snapshot.package_name}</p>}
    <p className="mb-1"><strong>{snapshot.issuer}</strong></p>
    {snapshot.signatory_name && <p className="small">{snapshot.signatory_name}{snapshot.signatory_title ? ` / ${snapshot.signatory_title}` : ""}</p>}
  </>;
}
