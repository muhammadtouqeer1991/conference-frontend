"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import {
  emailRoleCertificate,
  getEligibleRoleCertificates,
  getRoleCertificates,
  issueRoleCertificate,
  revokeRoleCertificate,
} from "@/services/certificates";

const certificateTypes = [
  ["speaker", "Speaker / presenter"],
  ["faculty", "Faculty chair / moderator"],
  ["sponsor", "Sponsor"],
];
const emptySources = { speaker: [], faculty: [], sponsor: [] };
const titles = Object.fromEntries(certificateTypes);

export default function RoleCertificatesPage() {
  const scope = useAdminEventScope();
  return <RoleCertificatesWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function RoleCertificatesWorkspace({ scope }) {
  const [sources, setSources] = useState(emptySources);
  const [templates, setTemplates] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [type, setType] = useState("speaker");
  const [templateId, setTemplateId] = useState("");
  const [busy, setBusy] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("eligible");
  const [issueId, setIssueId] = useState("");
  const [revokeId, setRevokeId] = useState("");
  const [emailId, setEmailId] = useState("");
  const [revokeReasons, setRevokeReasons] = useState({});
  const canManage = scope.can("certificates.manage");
  const canManageSponsors = scope.can("sponsors.manage");
  const base = scope.eventId ? eventPath(scope.teamId, scope.eventId) : "";

  const loadData = useCallback(async () => {
    if (!base || !canManage) return;
    return Promise.all([
      api.get(`${base}/certificate-configuration`),
      getRoleCertificates(scope.teamId, scope.eventId),
      getEligibleRoleCertificates(scope.teamId, scope.eventId, "speaker"),
      getEligibleRoleCertificates(scope.teamId, scope.eventId, "faculty"),
      canManageSponsors ? getEligibleRoleCertificates(scope.teamId, scope.eventId, "sponsor") : Promise.resolve([]),
    ]);
  }, [base, canManage, canManageSponsors, scope.eventId, scope.teamId]);

  function applyData([configuration, history, speakers, faculty, sponsors]) {
    setTemplates(configuration.data.data.templates);
    setCertificates(history.data);
    setSources({ speaker: speakers, faculty, sponsor: sponsors });
    setLoaded(true);
  }

  useEffect(() => {
    if (!base || !canManage) return undefined;
    let active = true;
    loadData().then((data) => { if (active && data) applyData(data); })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [base, canManage, loadData]);

  async function reload() {
    const data = await loadData();
    if (data) applyData(data);
  }

  async function issue(source) {
    setBusy(source.source_id);
    setError("");
    setNotice("");
    try {
      const certificate = await issueRoleCertificate(scope.teamId, scope.eventId, type, source.source_id, templateId);
      setNotice(`${titles[type]} certificate ${certificate.certificate_number} issued to ${certificate.recipient_name}.`);
      setIssueId("");
      await reload();
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setBusy("");
    }
  }

  async function revoke(certificate) {
    const reason = revokeReasons[certificate.id]?.trim() || "";
    if (reason.length < 10) {
      setError("Enter a revocation reason of at least 10 characters.");
      return;
    }
    setBusy(certificate.id);
    setError("");
    setNotice("");
    try {
      await revokeRoleCertificate(scope.teamId, scope.eventId, certificate.id, reason);
      setNotice(`Certificate ${certificate.certificate_number} revoked.`);
      setRevokeId("");
      await reload();
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setBusy("");
    }
  }

  async function send(certificate) {
    setBusy(certificate.id);
    setError("");
    setNotice("");
    try {
      const result = await emailRoleCertificate(scope.teamId, scope.eventId, certificate.id);
      setNotice(`Email ${result.status}.`);
      setEmailId("");
      await reload();
    } catch (failure) {
      setError(getApiError(failure));
      try { await reload(); } catch (reloadFailure) { setError(getApiError(reloadFailure)); }
    } finally {
      setBusy("");
    }
  }

  const choices = sources[type] || [];
  const availableTemplates = templates.filter((template) => template.is_active && template.certificate_type === type);
  const validCount = certificates.filter((certificate) => certificate.status === "valid").length;
  const revokedCount = certificates.filter((certificate) => certificate.status !== "valid").length;
  const templateHref = `/admin/certificate-templates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;
  const issueHref = `/admin/certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;

  return <main className="workspace-page">
    <header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={issueHref}>Delegate certificates</Link><Link href={templateHref}>Templates & credits</Link></header>
    <section className="workspace-content container">
      <header className="role-certificate-page-heading"><div><span className="eyebrow">Role awards</span><h1>Speaker, faculty & sponsor certificates</h1><p>Issue final certificates only after event and source eligibility are verified.</p></div><Link className="btn btn-outline-primary" href={templateHref}>Manage certificate designs</Link></header>
      <AdminEventScope scope={scope} disabled={Boolean(busy)} />
      {error && <p className="alert alert-danger" role="alert">{error}</p>}
      {notice && <p className="alert alert-success" role="status">{notice}</p>}
      {!scope.loading && scope.teamId && !canManage && <p className="alert alert-danger" role="alert">Manage certificates permission is required for this event team.</p>}
      {base && canManage && <>
        <div className="role-certificate-summary">
          <article><span>01</span><div><small>Speaker recipients</small><strong>{sources.speaker.length}</strong></div></article>
          <article><span>02</span><div><small>Faculty recipients</small><strong>{sources.faculty.length}</strong></div></article>
          <article><span>03</span><div><small>Sponsor recipients</small><strong>{sources.sponsor.length}</strong></div></article>
          <article><span>04</span><div><small>Valid / revoked</small><strong>{validCount} / {revokedCount}</strong></div></article>
        </div>
        <nav className="role-certificate-tabs" aria-label="Role certificate sections">
          <button type="button" className={activeTab === "eligible" ? "active" : ""} aria-current={activeTab === "eligible" ? "page" : undefined} onClick={() => setActiveTab("eligible")}><span>1</span>Eligible recipients</button>
          <button type="button" className={activeTab === "history" ? "active" : ""} aria-current={activeTab === "history" ? "page" : undefined} onClick={() => setActiveTab("history")}><span>2</span>Certificate history <b>{certificates.length}</b></button>
        </nav>
        {activeTab === "eligible" && <section>
          <div className="role-certificate-controls"><label>Certificate type<select className="form-select mt-2" value={type} onChange={(event) => { setType(event.target.value); setTemplateId(""); setIssueId(""); }}>{certificateTypes.filter(([value]) => value !== "sponsor" || canManageSponsors).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>Certificate template<select className="form-select mt-2" value={templateId} onChange={(event) => setTemplateId(event.target.value)}><option value="">Standard {titles[type]} certificate</option>{availableTemplates.map((template) => <option value={template.id} key={template.id}>{template.name}</option>)}</select></label></div>
          <div className="role-certificate-section-heading"><div><span className="eyebrow">Verified sources</span><h2>Eligible {titles[type].toLowerCase()} recipients</h2></div><span className="role-tag">{choices.length} found</span></div>
          {!loaded ? <p role="status">Loading eligibility and certificate history...</p> : type === "sponsor" && !canManageSponsors ? <div className="account-panel d-block role-certificate-empty"><h3>Sponsor permission required</h3><p>Manage sponsors permission is required before viewing or issuing sponsor certificates.</p></div> : !choices.length ? <div className="account-panel d-block role-certificate-empty"><h3>No eligible recipients</h3><p>Confirm the event end date and current speaker, faculty or sponsor eligibility. Sponsor certificates also require a verified paid invoice.</p></div> : <div className="role-certificate-recipient-list">{choices.map((source) => <article className="account-panel d-block role-certificate-recipient" key={source.source_id}>
            <div className="role-certificate-recipient-heading"><div><span className="role-tag status-published">Eligible</span><h3>{source.recipient_name}</h3><p>{source.source_label}</p></div><span className="role-certificate-source">{source.session_names?.length ? source.session_names.join(", ") : type === "sponsor" ? "Approved + verified paid booking" : "Accepted event duty"}</span></div>
            {issueId === source.source_id ? <div className="role-certificate-issue-confirm"><span>Confirm this recipient and source evidence before creating a final certificate.</span><div><button className="btn btn-sm btn-primary" disabled={Boolean(busy)} onClick={() => issue(source)}>{busy === source.source_id ? "Issuing..." : "Confirm issue"}</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setIssueId("")}>Cancel</button></div></div> : <button className="btn btn-primary" type="button" disabled={Boolean(busy)} onClick={() => setIssueId(source.source_id)}>Issue {titles[type].toLowerCase()}</button>}
          </article>)}</div>}
        </section>}
        {activeTab === "history" && <section>
          <div className="role-certificate-section-heading"><div><span className="eyebrow">Award history</span><h2>Issued role certificates</h2></div><span className="role-tag">{certificates.length} total</span></div>
          {!certificates.length ? <div className="account-panel d-block role-certificate-empty"><h3>No role certificates issued</h3><p>Issued speaker, faculty and sponsor certificates will appear here with verification and email outcomes.</p></div> : <div className="role-certificate-history-list">{certificates.map((certificate) => <article className="account-panel d-block role-certificate-history-card" key={certificate.id}>
            <div className="role-certificate-history-heading"><div><span className={`role-tag ${certificate.status === "valid" ? "status-published" : "status-cancelled"}`}>{certificate.status}</span><h3>{certificate.recipient_name}</h3><p>{certificate.display_snapshot.role_label} · {certificate.certificate_number}</p></div><Link className="btn btn-sm btn-outline-primary" href={`/certificates/verify/${certificate.verification_code}`}>Public verification</Link></div>
            <p className="role-certificate-meta">{certificate.conference_name} · Issued {new Date(certificate.issued_at).toLocaleString()} · Version {certificate.version}</p>
            {certificate.status === "valid" && <div className="role-certificate-actions">
              {emailId === certificate.id ? <div className="role-certificate-inline-confirm"><span>Send/re-send to the certificate owner&apos;s account email only?</span><div><button className="btn btn-sm btn-outline-primary" disabled={Boolean(busy)} onClick={() => send(certificate)}>Confirm email</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setEmailId("")}>Cancel</button></div></div> : <button className="btn btn-sm btn-outline-primary" disabled={Boolean(busy)} onClick={() => setEmailId(certificate.id)}>Send / re-send email</button>}
              {revokeId === certificate.id ? <div className="role-certificate-revoke-confirm"><label>Revocation reason (minimum 10 characters)<textarea className="form-control mt-1" rows={2} maxLength={500} value={revokeReasons[certificate.id] || ""} onChange={(event) => setRevokeReasons((current) => ({ ...current, [certificate.id]: event.target.value }))} /></label><div><button className="btn btn-sm btn-outline-danger" disabled={Boolean(busy)} onClick={() => revoke(certificate)}>Confirm revoke</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setRevokeId("")}>Cancel</button></div></div> : <button className="btn btn-sm btn-outline-danger" disabled={Boolean(busy)} onClick={() => setRevokeId(certificate.id)}>Revoke</button>}
            </div>}
            {certificate.delivery_attempts?.length > 0 && <ul className="role-certificate-delivery-history">{certificate.delivery_attempts.map((attempt, index) => <li key={`${attempt.created_at}-${index}`}>Email {attempt.status}{attempt.sent_at ? ` · sent ${new Date(attempt.sent_at).toLocaleString()}` : ""}{attempt.failure_code ? ` · ${attempt.failure_code}` : ""}</li>)}</ul>}
            {certificate.revocation_reason && <p className="role-certificate-revoke-note">Revocation reason: {certificate.revocation_reason}</p>}
          </article>)}</div>}
        </section>}
      </>}
    </section>
  </main>;
}
