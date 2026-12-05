"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import ScientificDocuments from "@/components/ScientificDocuments";
import { getApiError } from "@/services/auth";
import { getSpeakerApplications, getPresentations, decideSpeaker } from "@/services/scientific";
import { getProgramSessions } from "@/services/program";
import FacultyWorkflow from "@/components/FacultyWorkflow";
import FacultyLogistics from "@/components/FacultyLogistics";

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
  useEffect(() => {
    if (!eventId || !canManage) return;
    let active = true;
    Promise.all([getSpeakerApplications(teamId, eventId), getPresentations(teamId, eventId), getProgramSessions(teamId, eventId)])
      .then(([records, files, program]) => { if (active) { setApplications(records); setDocuments(files); setSessions(program.data); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [teamId, eventId, canManage]);
  async function decide(application, decision) {
    setError(""); setNotice(""); setBusy(true);
    try {
      const result = await decideSpeaker(scope.teamId, scope.eventId, application.id, { decision, decision_notes: notes[application.id]?.trim() || null, confirmed: Boolean(confirmations[application.id]) });
      setApplications((current) => current.map((record) => record.id === application.id ? result : record));
      setNotice(decision === "approved" ? "Approved. The applicant now has speaker access and an event speaker profile. Assign the profile to sessions in Event schedule. No entry pass or company-admin access was granted." : "Application rejected and applicant notified in-app.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  const programHref = `/admin/program?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`;
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={programHref}>Event schedule</Link></header><section className="workspace-content container"><h1>Speaker applications & presentations</h1><p className="text-secondary">Review proposals before the event starts. Approval grants speaker access to the applicant and creates an event speaker profile for session assignment. Speaker access does not grant company-admin tools, entry passes or registration; these remain separate. Decisions are final. Another manager must review your own application.</p><AdminEventScope scope={scope} disabled={busy} />
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {scope.teamId && !scope.loading && !scope.can("conferences.manage") && <p role="alert">You need Manage conferences permission for this team.</p>}
    {scope.eventId && scope.can("conferences.manage") && (loading ? <p role="status">Loading applications...</p> : <><h2 className="h4">Speaker proposals</h2>{!applications.length ? <p>No speaker applications for this event.</p> : applications.map((application) => <article className="account-panel d-block mb-3" key={application.id}><span className="role-tag">{application.status}</span><h3 className="h5 mt-2">{application.proposed_title}</h3><p>{application.name} · {application.applicant?.email} · {application.affiliation}</p><p>{application.bio}</p><p>{application.proposal}</p><p className="small">{application.reference} · {new Date(application.submitted_at).toLocaleString()}</p>
      {application.decision_notes && <p><strong>Decision feedback:</strong> {application.decision_notes}</p>}
      {application.status === "submitted" && application.applicant?.id === scope.user?.id && <p role="note">This is your application. Another event manager must review it.</p>}
      {application.status === "submitted" && application.applicant?.id !== scope.user?.id && <fieldset disabled={busy}><legend className="visually-hidden">Decision for {application.proposed_title}</legend><label className="d-block mb-2">Decision feedback<textarea className="form-control mt-1" maxLength={5000} value={notes[application.id] || ""} onChange={(event) => setNotes({ ...notes, [application.id]: event.target.value })} /></label><p className="small">Rejection requires at least 10 characters of feedback.</p><label className="d-flex gap-2 mb-2"><input type="checkbox" checked={Boolean(confirmations[application.id])} onChange={(event) => setConfirmations({ ...confirmations, [application.id]: event.target.checked })} />I have reviewed this application and confirm this final decision.</label><button className="btn btn-primary me-2" disabled={!confirmations[application.id]} onClick={() => decide(application, "approved")}>Approve speaker</button><button className="btn btn-outline-danger" disabled={!confirmations[application.id]} onClick={() => decide(application, "rejected")}>Reject application</button></fieldset>}
      {application.status === "approved" && <Link href={programHref}>Assign speaker to sessions</Link>}
    </article>)}<h2 className="h4 mt-4">Private session presentations</h2>{!documents.length ? <p>No presentation PDFs uploaded. Approved applicants upload after the organizer assigns a session.</p> : [...new Set(documents.map((document) => `${document.speaker_application_id}:${document.conference_session_id}`))].map((key) => {
      const files = documents.filter((document) => `${document.speaker_application_id}:${document.conference_session_id}` === key);
      const application = applications.find((record) => record.id === files[0].speaker_application_id);
      const session = sessions.find((record) => record.id === files[0].conference_session_id);
      return <article key={key} className="account-panel d-block mb-3"><h3 className="h5">{session?.title || "Archived session"} · {application?.name || "Speaker"}</h3><ScientificDocuments documents={files} label="Presentation" /></article>;
    })}</>)}
    {eventId && canManage && <><p>New speaker approval requires independent review of the applicant&apos;s latest private conflict-of-interest declaration below.</p><FacultyWorkflow base={`/organizations/${encodeURIComponent(teamId)}/conferences/${encodeURIComponent(eventId)}`} sessions={sessions} actorId={scope.user?.id} /></>}
    {eventId && canManage && <FacultyLogistics base={`/organizations/${encodeURIComponent(teamId)}/conferences/${encodeURIComponent(eventId)}`} actorId={scope.user?.id} />}
  </section></main>;
}
