"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import CertificateDetails from "@/components/CertificateDetails";
import { getApiError } from "@/services/auth";
import { eventPath, getAllRecords } from "@/services/admin-events";
import {
  getConferenceCertificates,
  getCertificateConfiguration,
  getEligibleCertificateAttendees,
  issueParticipationCertificate,
  revokeParticipationCertificate,
} from "@/services/certificates";

export default function CertificatesAdminPage() {
  const scope = useAdminEventScope(true);
  return <CertificateWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function CertificateWorkspace({ scope }) {
  const router = useRouter();
  const [records, setRecords] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [savingId, setSavingId] = useState("");
  const [loadError, setLoadError] = useState(null);
  const [templateId, setTemplateId] = useState("");
  const canManage = Boolean(scope.teamId && scope.eventId && scope.can("certificates.manage"));
  const requestKey = `${scope.teamId}:${scope.eventId}:${query}:${attempt}`;

  useEffect(() => {
    if (!canManage) return undefined;
    let active = true;
    Promise.all([
      getEligibleCertificateAttendees(scope.teamId, scope.eventId, {
        per_page: 100,
        ...(query ? { search: query } : {}),
      }),
      getConferenceCertificates(scope.teamId, scope.eventId),
      getCertificateConfiguration(scope.teamId, scope.eventId),
    ])
      .then(([eligibleResponse, certificatesResponse, config]) => {
        if (!active) return;
        setRecords({
          key: requestKey,
          eligible: eligibleResponse.data,
          certificates: certificatesResponse.data,
          configuration: config,
        });
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
        } else setLoadError({ key: requestKey, message: getApiError(requestError) });
      });

    return () => {
      active = false;
    };
  }, [scope.teamId, scope.eventId, canManage, query, attempt, requestKey, router]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  async function handleIssue(checkIn) {
    if (checkIn.pending_session_exits > 0) return;
    const approved = window.confirm(
      `Issue a certificate to ${checkIn.delegate_name}? Confirm all session exits have been recorded. Issuing the certificate locks this attendee's attendance records.`,
    );
    if (!approved) return;
    setSavingId(checkIn.id);
    setError("");
    setNotice("");
    try {
      const certificate = await issueParticipationCertificate(scope.teamId, scope.eventId, checkIn.id, templateId);
      setNotice(`Certificate ${certificate.certificate_number} issued to ${certificate.recipient_name}.`);
      reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  async function handleRevoke(certificate) {
    const reason = window.prompt(`Why are you revoking certificate ${certificate.certificate_number}?`);
    if (reason === null) return;
    if (reason.trim().length < 10) {
      setError("Enter a revocation reason of at least 10 characters.");
      return;
    }
    setSavingId(certificate.id);
    setError("");
    setNotice("");
    try {
      await revokeParticipationCertificate(scope.teamId, scope.eventId, certificate.id, reason.trim());
      setNotice(`Certificate ${certificate.certificate_number} revoked.`);
      reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  const currentRecords = records?.key === requestKey ? records : null;
  const currentError = loadError?.key === requestKey ? loadError.message : "";
  const loading = scope.loading || (canManage && !currentRecords && !currentError);
  const eligible = currentRecords?.eligible || [];
  const certificates = currentRecords?.certificates || [];
  const configuration = currentRecords?.configuration || { templates: [], settings: null };
  return <section>
    <div className="super-admin-page-heading">
      <div>
        <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Certificates</p>
        <h1>Issue certificates</h1>
        <p>Issue a delegate certificate after the event ends and attendance is complete.</p>
      </div>
    </div>
    <AdminEventScope scope={scope} disabled={Boolean(savingId)} />
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {currentError && <div className="alert alert-danger" role="alert">{currentError}<button type="button" className="btn btn-outline-secondary ms-2" onClick={reload}>Retry certificates</button></div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}
    {!scope.loading && scope.teamId && !scope.can("certificates.manage") && <div className="alert alert-warning" role="alert">You need Manage certificates permission for this event team.</div>}
    {canManage && <>
      {loading ? <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading certificate records...</p></div> : !currentError && <>
        <section className="account-panel d-block mb-4">
          <h2 className="h5">Certificate design &amp; award</h2>
          <label>Use template<select className="form-select mt-1" value={templateId} disabled={Boolean(savingId)} onChange={(event) => setTemplateId(event.target.value)}>
            <option value="">Standard participation certificate</option>
            {configuration.templates.filter((template) => template.is_active).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
          </select></label>
          <p className="mt-2">{configuration.settings?.credits_enabled ? `${configuration.settings.credit_type} credits are calculated from completed session attendance. Accreditation details are supplied by the organizer.` : "No CME / CPD credits are configured."}</p>
          <Link href={`/admin/certificate-templates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Manage certificate templates &amp; credits</Link>{" · "}
          <Link href={`/admin/role-certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Issue speaker, faculty &amp; sponsor certificates</Link>
          <p className="small mt-2 mb-0">Check session exits before issuing. An issued certificate locks that attendee&apos;s attendance records.</p>
        </section>
        <form className="d-flex gap-2 mb-3" onSubmit={(event) => {
          event.preventDefault();
          setQuery(search.trim());
        }}>
          <label className="visually-hidden" htmlFor="certificate-search">Search eligible attendees</label>
          <input id="certificate-search" className="form-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search attendee name or registration number" />
          <button className="btn btn-outline-secondary" type="submit">Search</button>
        </form>

        <section className="mb-5">
          <h2 className="h5 mb-3">Eligible checked-in delegates</h2>
          <p className="text-secondary small">Eligibility requires a valid pass, approval, payment clearance, gate entry and an ended event.</p>
          {eligible.length === 0 ? <div className="account-panel"><div><h2>No eligible delegates</h2><p>Certificates become available after the conference has ended for delegates with valid check-in.</p></div></div> : (
            <div className="table-responsive account-panel d-block">
              <table className="table align-middle mb-0">
                <thead><tr><th>Delegate</th><th>Registration</th><th>Checked in</th><th>Session exits</th><th><span className="visually-hidden">Action</span></th></tr></thead>
                <tbody>{eligible.map((attendee) => (
                  <tr key={attendee.id}>
                    <td><strong>{attendee.delegate_name}</strong><div className="small text-secondary">{attendee.category}</div></td>
                    <td>{attendee.registration_number}</td>
                    <td>{new Date(attendee.checked_in_at).toLocaleString()}</td>
                    <td>{attendee.pending_session_exits > 0 ? `${attendee.pending_session_exits} exit${attendee.pending_session_exits === 1 ? "" : "s"} still to record` : "Complete"}</td>
                    <td className="text-end"><button className="btn btn-sm btn-primary" type="button" disabled={savingId === attendee.id || attendee.pending_session_exits > 0} onClick={() => handleIssue(attendee)}>{savingId === attendee.id ? "Issuing..." : "Issue certificate"}</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h2 className="h5 mb-3">Issued certificates</h2>
          {certificates.length === 0 ? <p className="text-secondary">Issued certificates will appear here with their verification numbers.</p> : (
            <div className="d-grid gap-2">
              {certificates.map((certificate) => (
                <article className="account-panel" key={certificate.id}>
                  <div>
                    <span className={`role-tag ${certificate.status === "valid" ? "status-published" : "status-cancelled"}`}>{certificate.status}</span>
                    <strong className="d-block mt-2">{certificate.recipient_name}</strong>
                    {certificate.display_snapshot && <h3 className="h6 mt-2">{certificate.display_snapshot.heading}</h3>}
                    <span className="small text-secondary">{certificate.certificate_number} · Issued {new Date(certificate.issued_at).toLocaleDateString()}</span>
                    <CertificateDetails snapshot={certificate.display_snapshot} revoked={certificate.status === "revoked"} />
                    <Link href={`/certificates/verify/${certificate.verification_code}`}>Verify certificate</Link>
                    {certificate.revocation_reason && <p className="small text-secondary mb-0">Reason: {certificate.revocation_reason}</p>}
                  </div>
                  {certificate.status === "valid" && <button className="btn btn-sm btn-outline-danger" type="button" disabled={Boolean(savingId)} onClick={() => handleRevoke(certificate)}>Revoke</button>}
                </article>
              ))}
            </div>
          )}
        </section>
      </>}
    </>}
  </section>;
}
