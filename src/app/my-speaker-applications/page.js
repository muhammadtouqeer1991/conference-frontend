"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, getApiError } from "@/services/auth";
import { getMySpeakerApplications, getMyScientificDocuments } from "@/services/scientific";
import ScientificDocuments from "@/components/ScientificDocuments";
import EventDashboardShell from "@/components/EventDashboardShell";

export default function MySpeakerApplicationsPage() {
  const router = useRouter();
  const [applications, setApplications] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => Promise.all([getMySpeakerApplications(), getMyScientificDocuments()]))
      .then(([records, files]) => { if (active) { setApplications(records); setDocuments(files); } })
      .catch((failure) => { if (active) { if (failure.response?.status === 401) router.replace("/login"); else setError(getApiError(failure)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);
  return <EventDashboardShell personal><section className="workspace-content personal-tool-content">
    <h1>My speaker applications</h1><p className="text-secondary">Apply from an upcoming event page. After approval, this account receives speaker access and the event team assigns its profile to sessions. Presentation files remain private and session-scoped; entry registration, passes and company-admin access stay separate.</p>
    <p><Link href="/conferences">Browse events</Link></p>
    <p><Link href="/my-faculty">Submit private COI declaration & manage faculty invitations</Link>. New speaker approval requires independent review of your latest declaration.</p>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}
    {loading ? <p role="status">Loading speaker applications...</p> : !applications.length ? <p>No speaker applications yet. <Link href="/conferences">Choose an upcoming event</Link>.</p> : applications.map((application) => <article key={application.id} className="account-panel d-block mb-4">
      <span className="role-tag">{application.status}</span><h2 className="mt-2">{application.proposed_title}</h2><p>{application.conference.name} · {application.reference}</p><p>{application.proposal}</p>
      {application.decision_notes && <p><strong>Organizer feedback:</strong> {application.decision_notes}</p>}
      {application.status === "approved" && <><h3 className="h5">My assigned sessions</h3>{!application.sessions?.length ? <p>The event team has not assigned a session yet.</p> : application.sessions.map((session) => <section className="border-top pt-3 mb-3" key={session.id}><h4 className="h6">{session.title}</h4><p className="small">{session.status} · {new Date(session.starts_at).toLocaleString()} · {session.hall?.name || "Room not assigned"}</p><ScientificDocuments label="Presentation" sessionId={session.id} documents={documents.filter((document) => document.speaker_application_id === application.id && document.conference_session_id === session.id)}
        uploadPath={application.uploads_open && new Date(session.starts_at) > new Date() ? `/speaker-applications/${encodeURIComponent(application.id)}/presentation` : undefined}
        lockedReason="Presentation uploads are closed. Approval, an active speaker profile and an assigned session that has not started are required."
        onUploaded={(document) => setDocuments((current) => [document, ...current])} /></section>)}</>}
      {[...new Set(documents.filter((document) => document.speaker_application_id === application.id && !application.sessions?.some((session) => session.id === document.conference_session_id)).map((document) => document.conference_session_id))].map((sessionId) => <ScientificDocuments key={sessionId} label="Archived/unassigned session presentation" documents={documents.filter((document) => document.speaker_application_id === application.id && document.conference_session_id === sessionId)} />)}
    </article>)}
  </section></EventDashboardShell>;
}
