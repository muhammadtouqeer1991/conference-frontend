"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { getAllRecords, eventPath } from "@/services/admin-events";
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
    setTemplateId("");
    setLoaded(true);
  }

  useEffect(() => {
    if (!base || !canManage) return undefined;
    let active = true;
    loadData().then((data) => { if (active) applyData(data); })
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
      await reload();
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setBusy("");
    }
  }

  async function revoke(certificate) {
    const reason = window.prompt(`Why are you revoking ${certificate.certificate_number}?`);
    if (reason === null) return;
    if (reason.trim().length < 10) {
      setError("Enter a revocation reason of at least 10 characters.");
      return;
    }
    setBusy(certificate.id);
    setError("");
    try {
      await revokeRoleCertificate(scope.teamId, scope.eventId, certificate.id, reason.trim());
      setNotice(`Certificate ${certificate.certificate_number} revoked.`);
      await reload();
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setBusy("");
    }
  }

  async function send(certificate) {
    if (!window.confirm(`Send or re-send ${certificate.certificate_number} to the certificate owner's account email using the configured mail transport?`)) return;
    setBusy(certificate.id);
    setError("");
    setNotice("");
    try {
      const result = await emailRoleCertificate(scope.teamId, scope.eventId, certificate.id);
      setNotice(`Email ${result.status}.`);
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      try { await reload(); }
      catch (failure) { setError(getApiError(failure)); }
      setBusy("");
    }
  }

  const choices = sources[type] || [];
  const availableTemplates = templates.filter((template) => template.is_active && template.certificate_type === type);
  return <main className="workspace-page">
    <header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/admin/certificates">Delegate certificates</Link><Link href="/admin/certificate-templates">Templates & credits</Link></header>
    <section className="workspace-content container">
      <h1>Speaker, faculty & sponsor certificates</h1>
      <p className="text-secondary">Certificates are issued only after the event ends. Speakers need an approved account-linked application and a published session. Faculty need an accepted chair/moderator duty. Sponsors need an approved booking with a verified paid invoice. Email is sent only after an organizer explicitly confirms; account email is used, not sponsor contact email.</p>
      <AdminEventScope scope={scope} disabled={Boolean(busy)} />
      {error && <p className="alert alert-danger mt-3" role="alert">{error}</p>}
      {notice && <p className="alert alert-success mt-3" role="status">{notice}</p>}
      {!scope.loading && scope.teamId && !canManage && <p role="alert">You need Manage certificates permission for this event team.</p>}
      {base && canManage && <>
        <form className="account-panel d-block mt-4" onSubmit={(event) => event.preventDefault()}>
          <h2 className="h4">Eligible recipients</h2>
          <label className="d-block mb-3">Certificate type<select className="form-select mt-1" value={type} onChange={(event) => { setType(event.target.value); setTemplateId(""); }}>
            {certificateTypes.filter(([value]) => value !== "sponsor" || canManageSponsors).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <label className="d-block mb-3">Template<select className="form-select mt-1" value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
            <option value="">Standard {titles[type]} certificate</option>{availableTemplates.map((template) => <option value={template.id} key={template.id}>{template.name}</option>)}
          </select></label>
          {!loaded ? <p role="status">Loading eligibility and certificate history...</p> : !choices.length ?
            <p>No eligible {titles[type].toLowerCase()} sources. Confirm event completion and current source/payment status.</p> :
            <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Recipient</th><th>Eligible source</th><th>Sessions / evidence</th><th /></tr></thead>
              <tbody>{choices.map((source) => <tr key={source.source_id}>
                <td>{source.recipient_name}</td><td>{source.source_label}</td>
                <td>{source.session_names?.length ? source.session_names.join(", ") : type === "sponsor" ? "Approved + verified paid booking" : "Accepted event duty"}</td>
                <td className="text-end"><button className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={() => issue(source)}>Issue {titles[type].toLowerCase()} certificate</button></td>
              </tr>)}</tbody>
            </table></div>}
          {type === "sponsor" && !canManageSponsors && <p role="alert">Manage sponsors permission is also required for sponsor certificates.</p>}
          <p className="small text-secondary mb-0">Email uses the account owner&apos;s address only. The booking&apos;s separate business contact email is not used. A real email transport must be configured; log/array mailers are rejected as not delivered.</p>
        </form>

        <section className="mt-4"><h2 className="h4">Role certificate history & email outcomes</h2>
          {!certificates.length ? <p>No role certificates have been issued.</p> : <div className="d-grid gap-3">{certificates.map((certificate) => <article className="account-panel d-block" key={certificate.id}>
            <span className={`role-tag ${certificate.status === "valid" ? "status-published" : "status-cancelled"}`}>{certificate.status}</span>
            <h3 className="h5 mt-2">{certificate.display_snapshot.role_label} / {certificate.recipient_name} / v{certificate.version}</h3>
            <p>{certificate.conference_name} / {certificate.certificate_number} / issued {new Date(certificate.issued_at).toLocaleString()}</p>
            <p>{certificate.display_snapshot.proposed_title || certificate.display_snapshot.company_name || certificate.display_snapshot.package_name || certificate.display_snapshot.session_title || ""}</p>
            <div className="d-flex flex-wrap gap-2"><Link href={`/certificates/verify/${certificate.verification_code}`}>Public verification</Link>
              {certificate.status === "valid" && <button className="btn btn-outline-primary btn-sm" disabled={Boolean(busy)} onClick={() => send(certificate)}>Send / re-send email</button>}
              {certificate.status === "valid" && <button className="btn btn-outline-danger btn-sm" disabled={Boolean(busy)} onClick={() => revoke(certificate)}>Revoke</button>}
            </div>
            {certificate.delivery_attempts?.length > 0 && <ul className="small mt-3 mb-0">{certificate.delivery_attempts.map((attempt, index) =>
              <li key={`${attempt.created_at}-${index}`}>Email {attempt.status}{attempt.sent_at ? ` / sent ${new Date(attempt.sent_at).toLocaleString()}` : ""}{attempt.failure_code ? ` / ${attempt.failure_code}` : ""}</li>)}</ul>}
            {certificate.revocation_reason && <p className="small text-secondary mt-2 mb-0">Revocation reason: {certificate.revocation_reason}</p>}
          </article>)}</div>}
        </section>
      </>}
    </section>
  </main>;
}
