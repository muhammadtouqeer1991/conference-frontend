"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, getApiError } from "@/services/auth";
import { getManagedSpeakerSchedule, getMySpeakerApplications, getMyScientificDocuments } from "@/services/scientific";
import ScientificDocuments from "@/components/ScientificDocuments";
import EventDashboardShell from "@/components/EventDashboardShell";
import useEventSession from "@/services/use-event-session";
import { isSpeakerOnly } from "@/services/auth-navigation";

export default function MySpeakerApplicationsPage() {
  const router = useRouter();
  const { user } = useEventSession();
  const speakerOnly = isSpeakerOnly(user);
  const [applications, setApplications] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("applications");
  const [managedSchedule, setManagedSchedule] = useState([]);
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => Promise.all([
      getMySpeakerApplications(),
      getMyScientificDocuments(),
      getManagedSpeakerSchedule().catch(() => []),
    ]))
      .then(([records, files, managed]) => { if (active) { setApplications(records); setDocuments(files); setManagedSchedule(managed); } })
      .catch((failure) => { if (active) { if (failure.response?.status === 401) router.replace("/login"); else setError(getApiError(failure)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);
  const submittedCount = applications.filter((application) => application.status === "submitted").length;
  const approvedCount = applications.filter((application) => application.status === "approved").length;
  const rejectedCount = applications.filter((application) => application.status === "rejected").length;
  const assignedSessionCount = applications.reduce((total, application) => total + (application.sessions?.length || 0), 0)
    + managedSchedule.reduce((total, event) => total + event.sessions.length, 0);
  return <EventDashboardShell personal><section className="workspace-content personal-tool-content personal-speaker-page">
    <header className="personal-speaker-heading"><div><span className="eyebrow">Speaker workspace</span><h1>My speaker applications</h1><p>Track proposals and upload presentation files for assigned sessions.</p></div><Link className="btn btn-outline-primary" href="/conferences">Browse events</Link></header>
    <div className="personal-speaker-summary"><article><span>01</span><div><small>Waiting review</small><strong>{submittedCount}</strong></div></article><article><span>02</span><div><small>Approved</small><strong>{approvedCount}</strong></div></article><article><span>03</span><div><small>Assigned sessions</small><strong>{assignedSessionCount}</strong></div></article><article><span>04</span><div><small>Rejected</small><strong>{rejectedCount}</strong></div></article></div>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}
    <nav className="personal-speaker-tabs" aria-label="Speaker application sections">
      <button type="button" className={activeTab === "applications" ? "active" : ""} aria-current={activeTab === "applications" ? "page" : undefined} onClick={() => setActiveTab("applications")}><span>1</span>Applications</button>
      <button type="button" className={activeTab === "sessions" ? "active" : ""} aria-current={activeTab === "sessions" ? "page" : undefined} onClick={() => setActiveTab("sessions")}><span>2</span>Assigned sessions <b>{assignedSessionCount}</b></button>
    </nav>
    {loading ? <p role="status" className="account-panel d-block">Loading speaker applications...</p> : activeTab === "applications" ? (!applications.length ? <div className="account-panel d-block personal-speaker-empty"><h3>{speakerOnly ? "No public speaker applications" : "No speaker applications yet"}</h3><p>{speakerOnly ? "Your event team created this account and speaker profile. Public proposals are not required for managed speakers." : "Choose an upcoming event and submit a proposal from its public page."}</p>{speakerOnly ? <Link className="btn btn-primary" href="/my-schedule">View assigned sessions</Link> : <Link className="btn btn-primary" href="/conferences">Browse events</Link>}</div> : <div className="personal-speaker-list">{applications.map((application) => <article key={application.id} className="account-panel d-block personal-speaker-card">
      <div className="personal-speaker-card-heading"><div><span className={`role-tag personal-speaker-status-${application.status}`}>{application.status}</span><h2>{application.proposed_title}</h2><p>{application.conference.name} · {application.reference}</p></div><span className="personal-speaker-reference">Speaker proposal</span></div>
      <div className="personal-speaker-proposal"><span>Proposal</span><p>{application.proposal}</p></div>
      {application.decision_notes && <p className="personal-speaker-feedback"><strong>Organizer feedback:</strong> {application.decision_notes}</p>}
      {application.status === "submitted" && <p className="personal-speaker-next">Waiting for organizer review.</p>}
      {application.status === "approved" && <div className="personal-speaker-approved"><span>Approved</span><p>{application.sessions?.length ? `${application.sessions.length} session${application.sessions.length === 1 ? "" : "s"} assigned` : "Waiting for a session assignment"}</p><button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setActiveTab("sessions")}>View assigned sessions</button></div>}
    </article>)}</div>) : <section className="personal-speaker-sessions">
      {!assignedSessionCount ? <div className="account-panel d-block personal-speaker-empty"><h3>No assigned sessions yet</h3><p>Presentation upload becomes available after the event team assigns you to a session.</p></div> : <>
      {managedSchedule.map((event) => <article key={event.conference.id} className="account-panel d-block personal-speaker-session-group"><div className="personal-speaker-card-heading"><div><span className="role-tag status-published">Company-managed speaker</span><h2>{event.conference.name}</h2></div></div>{event.sessions.map((session) => {
        const profile = event.profiles[0];
        return <section className="personal-speaker-session" key={session.id}><div><span>Assigned session</span><h3>{session.title}</h3><p>{session.status} · {new Date(session.starts_at).toLocaleString()} · {session.hall?.name || "Room not assigned"}</p></div><ScientificDocuments label="Presentation" sessionId={session.id} documents={documents.filter((document) => document.conference_session_id === session.id && !document.speaker_application_id)} uploadPath={new Date(session.starts_at) > new Date() ? `/speaker-profiles/${encodeURIComponent(profile.id)}/sessions/${encodeURIComponent(session.id)}/presentation` : undefined} lockedReason="Presentation uploads close when this session starts." onUploaded={(document) => setDocuments((current) => [document, ...current])} /></section>;
      })}</article>)}
      {applications.filter((application) => application.status === "approved").map((application) => <article key={application.id} className="account-panel d-block personal-speaker-session-group"><div className="personal-speaker-card-heading"><div><span className="role-tag status-published">Approved speaker</span><h2>{application.proposed_title}</h2><p>{application.conference.name}</p></div></div>{application.sessions?.map((session) => <section className="personal-speaker-session" key={session.id}><div><span>Assigned session</span><h3>{session.title}</h3><p>{session.status} · {new Date(session.starts_at).toLocaleString()} · {session.hall?.name || "Room not assigned"}</p></div><ScientificDocuments label="Presentation" sessionId={session.id} documents={documents.filter((document) => document.speaker_application_id === application.id && document.conference_session_id === session.id)}
        uploadPath={application.uploads_open && new Date(session.starts_at) > new Date() ? `/speaker-applications/${encodeURIComponent(application.id)}/presentation` : undefined}
        lockedReason="Presentation uploads are closed. Approval, an active speaker profile and an assigned session that has not started are required."
        onUploaded={(document) => setDocuments((current) => [document, ...current])} /></section>)}</article>)}
    </>}
    </section>}
  </section></EventDashboardShell>;
}
