"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import ScientificDocuments from "@/components/ScientificDocuments";
import { getApiError } from "@/services/auth";
import { getSpeakerApplications, getPresentations, decideSpeaker } from "@/services/scientific";
import { getProgramSessions } from "@/services/program";
import { api } from "@/services/api";

export default function SpeakerApplicationsPage() {
  const scope = useAdminEventScope();
  return <ApplicationWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function ApplicationWorkspace({ scope }) {
  const { teamId, eventId } = scope;
  const canManage = scope.can("conferences.manage");
  const [applications, setApplications] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [notes, setNotes] = useState({});
  const [confirmations, setConfirmations] = useState({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("applications");
  const [declarations, setDeclarations] = useState([]);
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewConfirmed, setReviewConfirmed] = useState({});
  useEffect(() => {
    if (!eventId || !canManage) return;
    let active = true;
    const base = `/organizations/${encodeURIComponent(teamId)}/conferences/${encodeURIComponent(eventId)}`;
    Promise.all([
      getSpeakerApplications(teamId, eventId),
      getPresentations(teamId, eventId),
      getProgramSessions(teamId, eventId),
      api.get(`${base}/faculty`).catch(() => ({ data: { data: { declarations: [] } } })),
    ])
      .then(([records, files, program, faculty]) => { if (active) { setApplications(records); setDocuments(files); setSessions(program.data); setDeclarations(faculty.data.data.declarations || []); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [teamId, eventId, canManage]);
  async function decide(application, decision) {
    if (decision === "rejected" && (notes[application.id]?.trim().length || 0) < 10) {
      setError("Enter at least 10 characters of feedback before rejecting this application.");
      return;
    }
    setError(""); setNotice(""); setBusy(true);
    try {
      const result = await decideSpeaker(scope.teamId, scope.eventId, application.id, { decision, decision_notes: notes[application.id]?.trim() || null, confirmed: Boolean(confirmations[application.id]) });
      setApplications((current) => current.map((record) => record.id === application.id ? result : record));
      setNotice(decision === "approved" ? "Approved. The applicant now has speaker access and an event speaker profile. Assign the profile to sessions in Event schedule. No entry pass or company-admin access was granted." : "Application rejected and applicant notified in-app.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  async function reviewDeclaration(declaration, status) {
    const notes = reviewNotes[declaration.id]?.trim() || "";
    if (notes.length < 10) {
      setError("Enter at least 10 characters of review notes.");
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const base = `/organizations/${encodeURIComponent(scope.teamId)}/conferences/${encodeURIComponent(scope.eventId)}`;
      const result = await api.post(`${base}/faculty-declarations/${encodeURIComponent(declaration.id)}/review`, {
        status,
        review_notes: notes,
        confirmed: true,
      });
      setDeclarations((current) => current.map((item) => item.id === declaration.id ? result.data.data : item));
      setNotice(status === "reviewed" ? "COI declaration reviewed. Speaker approval can now proceed." : "Declaration returned for revision.");
    } catch (failure) {
      setError(getApiError(failure));
    } finally {
      setBusy(false);
    }
  }
  const programHref = `/admin/program?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;
  const event = scope.events.find((item) => item.id === scope.eventId);
  const publicEventHref = event?.slug ? `/conferences/${encodeURIComponent(event.slug)}` : "/conferences";
  const submittedCount = applications.filter((application) => application.status === "submitted").length;
  const approvedCount = applications.filter((application) => application.status === "approved").length;
  const rejectedCount = applications.filter((application) => application.status === "rejected").length;
  const normalizedSearch = search.trim().toLowerCase();
  const visibleApplications = applications.filter((application) =>
    (statusFilter === "all" || application.status === statusFilter)
    && (!normalizedSearch || [application.name, application.applicant?.email, application.affiliation, application.proposed_title, application.reference]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(normalizedSearch)))
  );
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={programHref}>Event schedule</Link></header><section className="workspace-content container">
    <header className="speaker-app-page-heading"><div><span className="eyebrow">Scientific speakers</span><h1>Speaker applications</h1><p>Review proposals, approve independent speakers, and prepare session presentations.</p></div><Link className="btn btn-outline-primary" href={programHref}>Open event schedule</Link></header>
    <AdminEventScope scope={scope} disabled={busy} />
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {scope.teamId && !scope.loading && !scope.can("conferences.manage") && <p className="alert alert-danger" role="alert">Manage conferences permission is required for this event team.</p>}
    {scope.eventId && scope.can("conferences.manage") && <>
      {!loading && <div className="speaker-app-summary">
        <article><span>01</span><div><small>Waiting for review</small><strong>{submittedCount}</strong></div></article>
        <article><span>02</span><div><small>Approved speakers</small><strong>{approvedCount}</strong></div></article>
        <article><span>03</span><div><small>Rejected applications</small><strong>{rejectedCount}</strong></div></article>
        <article><span>04</span><div><small>Presentation files</small><strong>{documents.length}</strong></div></article>
      </div>}
      {!loading && <aside className="speaker-account-explanation"><span className="eyebrow">Speaker account flow</span><div><strong>1. Create or sign in</strong><p>The speaker uses a normal platform account from <Link href="/register">Registration</Link> or <Link href="/login">Login</Link>.</p></div><div><strong>2. Apply to this event</strong><p>The speaker opens <Link href={publicEventHref}>the public event page</Link> and submits “Apply as a speaker.”</p></div><div><strong>3. Approval unlocks uploads</strong><p><Link href="/my-speaker-applications">My speaker applications</Link> appears after approval. The organizer assigns a session, then its presentation PDF can be uploaded.</p></div></aside>}
      <nav className="speaker-app-tabs" aria-label="Speaker management sections">
        <button type="button" className={activeTab === "applications" ? "active" : ""} aria-current={activeTab === "applications" ? "page" : undefined} onClick={() => setActiveTab("applications")}><span>1</span>Proposals</button>
        <button type="button" className={activeTab === "presentations" ? "active" : ""} aria-current={activeTab === "presentations" ? "page" : undefined} onClick={() => setActiveTab("presentations")}><span>2</span>Presentations <b>{documents.length}</b></button>
      </nav>
      {loading ? <p className="account-panel d-block" role="status">Loading speaker applications...</p> : activeTab === "applications" && <div className="speaker-applications-layout">
        <section className="speaker-app-proposals">
          <div className="speaker-app-section-heading"><div><span className="eyebrow">Proposals</span><h2>Application review</h2></div><span className="role-tag">{visibleApplications.length} shown</span></div>
          <div className="speaker-app-filter-bar">
            <label>Search applications<input className="form-control mt-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, title or reference" /></label>
            <label>Status<select className="form-select mt-1" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="submitted">Waiting review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label>
          </div>
          {!applications.length ? <div className="account-panel d-block speaker-app-empty"><h3>No applications yet</h3><p>Speaker applications submitted from the public event page will appear here before the event starts.</p><Link className="btn btn-outline-primary" href="/admin/program">Open event program</Link></div> : !visibleApplications.length ? <div className="account-panel d-block speaker-app-empty"><h3>No matching applications</h3><p>Change the status or search text to show another proposal.</p></div> : visibleApplications.map((application) => {
            const latestDeclaration = declarations
              .filter((declaration) => declaration.user_id === application.applicant?.id)
              .sort((a, b) => b.version - a.version)[0];
            const coiReady = latestDeclaration?.status === "reviewed";
            return <article className="account-panel d-block speaker-application-card" key={application.id}>
            <div className="speaker-application-heading"><div><span className={`role-tag speaker-status-${application.status}`}>{application.status}</span><h3>{application.proposed_title}</h3><p>{application.name} · {application.applicant?.email}{application.affiliation ? ` · ${application.affiliation}` : ""}</p></div><span className="speaker-app-ref">{application.reference}</span></div>
            <div className="speaker-proposal-grid"><div><span className="speaker-field-label">Professional biography</span><p>{application.bio}</p></div><div><span className="speaker-field-label">Proposal</span><p>{application.proposal}</p></div></div>
            <p className="speaker-submitted-meta">Submitted {new Date(application.submitted_at).toLocaleString()}</p>
            {application.decision_notes && <p className="speaker-decision-feedback"><strong>Decision feedback:</strong> {application.decision_notes}</p>}
            {application.status === "submitted" && <div className={`speaker-coi-status ${coiReady ? "ready" : latestDeclaration?.status === "submitted" ? "pending" : "missing"}`}>
              <div><span className="speaker-field-label">Conflict-of-interest declaration</span><strong>{coiReady ? "Latest declaration reviewed" : latestDeclaration ? `Latest declaration: ${latestDeclaration.status}` : "Declaration not submitted"}</strong></div>
              {latestDeclaration && <p>{latestDeclaration.has_conflict ? "Conflict details disclosed privately." : "No conflicts declared."}{latestDeclaration.review_notes ? ` · ${latestDeclaration.review_notes}` : ""}</p>}
            </div>}
            {application.status === "submitted" && latestDeclaration?.status === "submitted" && latestDeclaration.user_id !== scope.user?.id && <fieldset className="speaker-coi-review" disabled={busy}>
              <legend>Review latest COI declaration</legend>
              {latestDeclaration.details && <p className="speaker-coi-details">{latestDeclaration.details}</p>}
              <label className="d-block mb-2">Review notes<textarea className="form-control mt-1" minLength={10} maxLength={5000} value={reviewNotes[latestDeclaration.id] || ""} onChange={(event) => setReviewNotes((current) => ({ ...current, [latestDeclaration.id]: event.target.value }))} /></label>
              <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={Boolean(reviewConfirmed[latestDeclaration.id])} onChange={(event) => setReviewConfirmed((current) => ({ ...current, [latestDeclaration.id]: event.target.checked }))} /><span>I independently reviewed this latest declaration.</span></label>
              <div className="d-flex flex-wrap gap-2"><button type="button" className="btn btn-sm btn-primary" disabled={!reviewConfirmed[latestDeclaration.id]} onClick={() => reviewDeclaration(latestDeclaration, "reviewed")}>Acknowledge reviewed</button><button type="button" className="btn btn-sm btn-outline-danger" disabled={!reviewConfirmed[latestDeclaration.id]} onClick={() => reviewDeclaration(latestDeclaration, "rejected")}>Return for revision</button></div>
            </fieldset>}
            {application.status === "submitted" && application.applicant?.id === scope.user?.id && <p className="alert alert-warning" role="note">Another event manager must review this application. You cannot approve or reject your own proposal.</p>}
            {application.status === "submitted" && application.applicant?.id !== scope.user?.id && <fieldset className="speaker-decision-panel" disabled={busy}><legend>Final decision</legend><label className="d-block mb-2">Decision feedback <span className="text-secondary">(required for rejection)</span><textarea className="form-control mt-1" maxLength={5000} value={notes[application.id] || ""} onChange={(event) => setNotes({ ...notes, [application.id]: event.target.value })} /></label><label className="d-flex gap-2 mb-3"><input type="checkbox" checked={Boolean(confirmations[application.id])} onChange={(event) => setConfirmations({ ...confirmations, [application.id]: event.target.checked })} /><span>I reviewed the proposal and declaration readiness.</span></label>{!coiReady && <p className="alert alert-warning">Approval is blocked until the latest COI declaration is reviewed.</p>}<div className="d-flex flex-wrap gap-2"><button className="btn btn-primary" disabled={!confirmations[application.id] || !coiReady} onClick={() => decide(application, "approved")}>Approve & add speaker role</button><button className="btn btn-outline-danger" disabled={!confirmations[application.id]} onClick={() => decide(application, "rejected")}>Reject application</button></div></fieldset>}
            {application.status === "approved" && <div className="speaker-approved-actions"><span>Approved profile ready</span><Link className="btn btn-outline-primary btn-sm" href={programHref}>Assign to sessions</Link></div>}
            </article>;
          })}
        </section>
        <aside className="account-panel d-block speaker-review-guide"><span className="eyebrow">Before approval</span><ol><li><strong>Review proposal</strong><p>Check biography, title, affiliation and submission.</p></li><li><strong>Check readiness</strong><p>The account should have an independently reviewed declaration before final approval.</p></li><li><strong>Confirm decision</strong><p>Approval adds speaker access. A rejection needs feedback.</p></li></ol><Link className="btn btn-outline-primary w-100" href="/my-faculty">Open faculty declarations</Link></aside>
      </div>}
      {!loading && activeTab === "presentations" && <section className="speaker-presentations-section">
        <div className="speaker-app-section-heading"><div><span className="eyebrow">Private files</span><h2>Session presentations</h2></div><span className="role-tag">{documents.length} files</span></div>
        {!documents.length ? <div className="account-panel d-block speaker-app-empty"><h3>No presentations uploaded</h3><p>Approved applicants can upload after the organizer assigns an active speaker profile to a session. Upload closes when the session starts.</p><Link className="btn btn-outline-primary" href={programHref}>Assign speaker to sessions</Link></div> : [...new Set(documents.map((document) => `${document.speaker_application_id}:${document.conference_session_id}`))].map((key) => {
          const files = documents.filter((document) => `${document.speaker_application_id}:${document.conference_session_id}` === key);
          const application = applications.find((record) => record.id === files[0].speaker_application_id);
          const session = sessions.find((record) => record.id === files[0].conference_session_id);
          return <article key={key} className="account-panel d-block speaker-presentation-card"><div><span className="speaker-field-label">{session?.title ? "Assigned session" : "Archived session"}</span><h3>{session?.title || "Session unavailable"} · {application?.name || "Speaker"}</h3></div><ScientificDocuments documents={files} label="Presentation" /></article>;
        })}
      </section>}
    </>}
  </section></main>;
}
