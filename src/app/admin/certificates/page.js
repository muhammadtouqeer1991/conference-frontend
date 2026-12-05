"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import CertificateDetails from "@/components/CertificateDetails";
import { getApiError } from "@/services/auth";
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
  const [activeTab, setActiveTab] = useState("eligible");
  const [issueId, setIssueId] = useState("");
  const [revokeId, setRevokeId] = useState("");
  const [revokeReasons, setRevokeReasons] = useState({});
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
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canManage, query, attempt, requestKey, router]);

  function reload() { setAttempt((value) => value + 1); }

  async function handleIssue(checkIn) {
    if (checkIn.pending_session_exits > 0) return;
    setSavingId(checkIn.id);
    setError("");
    setNotice("");
    try {
      const certificate = await issueParticipationCertificate(scope.teamId, scope.eventId, checkIn.id, templateId);
      setNotice(`Certificate ${certificate.certificate_number} issued to ${certificate.recipient_name}.`);
      setIssueId("");
      reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  async function handleRevoke(certificate) {
    const reason = revokeReasons[certificate.id]?.trim() || "";
    if (reason.length < 10) {
      setError("Enter a revocation reason of at least 10 characters.");
      return;
    }
    setSavingId(certificate.id);
    setError("");
    setNotice("");
    try {
      await revokeParticipationCertificate(scope.teamId, scope.eventId, certificate.id, reason);
      setNotice(`Certificate ${certificate.certificate_number} revoked.`);
      setRevokeId("");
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
  const readyEligible = eligible.filter((attendee) => attendee.pending_session_exits === 0).length;
  const pendingExits = eligible.filter((attendee) => attendee.pending_session_exits > 0).length;
  const validCertificates = certificates.filter((certificate) => certificate.status === "valid").length;
  const revokedCertificates = certificates.filter((certificate) => certificate.status === "revoked").length;
  const templateHref = `/admin/certificate-templates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;
  const roleCertificateHref = `/admin/role-certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;

  return <section className="certificates-page">
    <header className="certificates-page-heading">
      <div><span className="eyebrow">Delegate recognition</span><h1>Certificates & awards</h1><p>Issue participation certificates after gate and session attendance are complete.</p></div>
      <Link className="btn btn-outline-primary" href={templateHref}>Template & credit setup</Link>
    </header>
    <AdminEventScope scope={scope} disabled={Boolean(savingId)} />
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {currentError && <div className="alert alert-danger" role="alert">{currentError}<button type="button" className="btn btn-outline-secondary ms-2" onClick={reload}>Retry certificates</button></div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}
    {!scope.loading && scope.teamId && !scope.can("certificates.manage") && <div className="alert alert-warning" role="alert">You need Manage certificates permission for this event team.</div>}
    {canManage && <>
      {loading ? <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading certificate records...</p></div> : !currentError && <>
        <div className="certificates-summary">
          <article><span>01</span><div><small>Ready to issue</small><strong>{readyEligible}</strong></div></article>
          <article><span>02</span><div><small>Pending session exits</small><strong>{pendingExits}</strong></div></article>
          <article><span>03</span><div><small>Valid certificates</small><strong>{validCertificates}</strong></div></article>
          <article><span>04</span><div><small>Revoked certificates</small><strong>{revokedCertificates}</strong></div></article>
        </div>
        <nav className="certificates-tabs" aria-label="Certificate sections">
          <button type="button" className={activeTab === "eligible" ? "active" : ""} aria-current={activeTab === "eligible" ? "page" : undefined} onClick={() => setActiveTab("eligible")}><span>1</span>Eligible delegates</button>
          <button type="button" className={activeTab === "issued" ? "active" : ""} aria-current={activeTab === "issued" ? "page" : undefined} onClick={() => setActiveTab("issued")}><span>2</span>Issued certificates <b>{certificates.length}</b></button>
          <button type="button" className={activeTab === "setup" ? "active" : ""} aria-current={activeTab === "setup" ? "page" : undefined} onClick={() => setActiveTab("setup")}><span>3</span>Templates & setup</button>
        </nav>
        {activeTab === "eligible" && <section className="certificates-eligible-section">
          <div className="certificates-section-heading"><div><span className="eyebrow">Issue preparation</span><h2>Eligible delegates</h2></div><span className="role-tag">{eligible.length} found</span></div>
          <div className="certificates-filter-bar"><label>Search eligible delegates<input id="certificate-search" className="form-control mt-1" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); setQuery(search.trim()); } }} placeholder="Name or registration number" /></label><button className="btn btn-outline-secondary" type="button" onClick={() => setQuery(search.trim())}>Search</button></div>
          {eligible.length === 0 ? <div className="account-panel d-block certificates-empty"><h3>No eligible delegates yet</h3><p>Eligibility requires a valid pass, approval, payment clearance, gate entry, ended event and completed session exits.</p></div> : <div className="certificates-eligible-list">{eligible.map((attendee) => <article className="account-panel d-block certificate-eligible-card" key={attendee.id}>
            <div className="certificate-eligible-heading"><div><span className={attendee.pending_session_exits > 0 ? "role-tag status-pending" : "role-tag status-published"}>{attendee.pending_session_exits > 0 ? "Waiting exits" : "Ready to issue"}</span><h3>{attendee.delegate_name}</h3><p>{attendee.registration_number} · {attendee.category}</p></div><span className="certificate-checkin">Gate entry<br /><strong>{new Date(attendee.checked_in_at).toLocaleString()}</strong></span></div>
            <p className={attendee.pending_session_exits > 0 ? "certificate-readiness pending" : "certificate-readiness ready"}>{attendee.pending_session_exits > 0 ? `${attendee.pending_session_exits} session exit${attendee.pending_session_exits === 1 ? "" : "s"} still need to be recorded.` : "All required session exits are recorded."}</p>
            {issueId === attendee.id ? <div className="certificate-issue-confirm"><span>Confirm that attendance is complete. Issuing locks this attendee&apos;s attendance records.</span><div><button className="btn btn-sm btn-primary" type="button" disabled={savingId === attendee.id} onClick={() => handleIssue(attendee)}>{savingId === attendee.id ? "Issuing..." : "Confirm issue"}</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setIssueId("")}>Cancel</button></div></div> : <button className="btn btn-primary" type="button" disabled={savingId === attendee.id || attendee.pending_session_exits > 0} onClick={() => setIssueId(attendee.id)}>Issue certificate</button>}
          </article>)}</div>}
        </section>}
        {activeTab === "issued" && <section className="certificates-issued-section">
          <div className="certificates-section-heading"><div><span className="eyebrow">Certificate history</span><h2>Issued certificates</h2></div><span className="role-tag">{certificates.length} total</span></div>
          {certificates.length === 0 ? <div className="account-panel d-block certificates-empty"><h3>No certificates issued yet</h3><p>Issued participation certificates and verification links will appear here.</p></div> : <div className="certificates-issued-list">{certificates.map((certificate) => <article className="account-panel d-block certificate-issued-card" key={certificate.id}>
            <div className="certificate-issued-heading"><div><span className={`role-tag ${certificate.status === "valid" ? "status-published" : "status-cancelled"}`}>{certificate.status}</span><h3>{certificate.recipient_name}</h3>{certificate.display_snapshot && <p>{certificate.display_snapshot.heading}</p>}</div><Link className="btn btn-sm btn-outline-primary" href={`/certificates/verify/${certificate.verification_code}`}>Verify</Link></div>
            <p className="certificate-issued-meta">{certificate.certificate_number} · Issued {new Date(certificate.issued_at).toLocaleDateString()}</p>
            <CertificateDetails snapshot={certificate.display_snapshot} revoked={certificate.status === "revoked"} />
            {certificate.revocation_reason && <p className="certificate-revoke-note">Revocation reason: {certificate.revocation_reason}</p>}
            {certificate.status === "valid" && (revokeId === certificate.id ? <div className="certificate-revoke-confirm"><label>Revocation reason (minimum 10 characters)<textarea className="form-control mt-1" rows={2} maxLength={5000} value={revokeReasons[certificate.id] || ""} onChange={(event) => setRevokeReasons((current) => ({ ...current, [certificate.id]: event.target.value }))} /></label><div><button className="btn btn-sm btn-outline-danger" type="button" disabled={Boolean(savingId)} onClick={() => handleRevoke(certificate)}>Confirm revoke</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setRevokeId("")}>Cancel</button></div></div> : <button className="btn btn-sm btn-outline-danger" type="button" disabled={Boolean(savingId)} onClick={() => setRevokeId(certificate.id)}>Revoke certificate</button>)}
          </article>)}</div>}
        </section>}
        {activeTab === "setup" && <div className="certificates-setup-layout">
          <aside className="account-panel d-block certificates-template-state"><span className="eyebrow">Certificate award settings</span><h2>Choose template & credits</h2><label>Use template<select className="form-select mt-2" value={templateId} disabled={Boolean(savingId)} onChange={(event) => setTemplateId(event.target.value)}><option value="">Standard participation certificate</option>{configuration.templates.filter((template) => template.is_active).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label><p className="mt-3">{configuration.settings?.credits_enabled ? `${configuration.settings.credit_type} credits are enabled and calculated from completed session attendance.` : "No CME / CPD credits are configured."}</p><Link className="btn btn-outline-primary w-100" href={templateHref}>Manage templates & credit rules</Link></aside>
          <aside className="account-panel d-block certificates-role-link"><span className="eyebrow">Other awards</span><h2>Speaker, faculty & sponsor certificates</h2><p>Issue role-based certificates only after the event and source eligibility are confirmed.</p><Link className="btn btn-outline-primary w-100" href={roleCertificateHref}>Open role certificates</Link></aside>
        </div>}
      </>}
    </>}
  </section>;
}
