"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getConferenceOptions, getConferences, getOrganizations } from "@/services/conferences";
import {
  archiveProgramSession,
  archiveConferenceSpeaker,
  createConferenceSpeaker,
  createProgramSession,
  getConferenceSpeakers,
  getProgramSessions,
  getProgramTracks,
  updateConferenceSpeaker,
  updateProgramSession,
} from "@/services/program";

const initialSession = {
  title: "",
  description: "",
  conference_track_id: "",
  conference_topic_id: "",
  session_type: "presentation",
  status: "draft",
  hall_id: "",
  starts_at: "",
  ends_at: "",
  speaker_ids: [],
};

const initialSpeaker = { name: "", email: "", affiliation: "", bio: "" };

function toApiDate(value) {
  return value ? new Date(value).toISOString() : null;
}

function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatSessionDate(value, timezone) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone || "UTC",
  }).format(new Date(value));
}

function endTimeIsValid(startsAt, endsAt) {
  if (!startsAt || !endsAt) return true;
  return new Date(endsAt).getTime() > new Date(startsAt).getTime();
}

function roomOverlapLabel(hallId, sessions, startsAt, endsAt) {
  if (!hallId || !startsAt || !endsAt) return "";
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return "";
  const conflict = sessions.find((session) =>
    session.status !== "cancelled"
    && (session.hall_id === hallId || session.hall?.id === hallId)
    && new Date(session.starts_at).getTime() < end
    && new Date(session.ends_at).getTime() > start
  );
  return conflict ? " — already booked for this time" : "";
}

export default function ProgramPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferences, setConferences] = useState([]);
  const [conferenceId, setConferenceId] = useState("");
  const [venues, setVenues] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [sessionForm, setSessionForm] = useState(initialSession);
  const [editingSessionId, setEditingSessionId] = useState("");
  const [speakerForm, setSpeakerForm] = useState(initialSpeaker);
  const [editingSpeakerId, setEditingSpeakerId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [programStep, setProgramStep] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedConference = conferences.find((conference) => conference.id === conferenceId);
  const publishedSessions = sessions.filter((session) => session.status === "published").length;
  const draftSessions = sessions.filter((session) => session.status === "draft").length;
  const halls = useMemo(() => {
    const venue = venues.find((item) => item.id === selectedConference?.venue?.id);
    return venue?.halls || [];
  }, [selectedConference, venues]);

  useEffect(() => {
    let active = true;
    let hasOrganizations = false;

    getCurrentUser()
      .then(() => getOrganizations())
      .then((result) => {
        if (!active) return;
        hasOrganizations = result.length > 0;
        setOrganizations(result);
        const requestedTeam = new URLSearchParams(window.location.search).get("organizationId");
        setOrganizationId(result.some((team) => team.id === requestedTeam) ? requestedTeam : result[0]?.id || "");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active && !hasOrganizations) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!organizationId) return undefined;
    let active = true;

    Promise.all([
      getConferences(organizationId, { per_page: 100 }),
      getConferenceOptions(organizationId),
    ])
      .then(([conferencePage, options]) => {
        if (!active) return;
        setConferences(conferencePage.data);
        setVenues(options.venues);
        const query = new URLSearchParams(window.location.search);
        const requestedEvent = query.get("organizationId") === organizationId ? query.get("conferenceId") : null;
        setIsLoading(true);
        setConferenceId((current) => conferencePage.data.some((item) => item.id === current)
          ? current
          : conferencePage.data.some((item) => item.id === requestedEvent) ? requestedEvent : conferencePage.data[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;
    let active = true;

    Promise.all([
      getProgramSessions(organizationId, conferenceId),
      getConferenceSpeakers(organizationId, conferenceId),
      getProgramTracks(organizationId, conferenceId),
    ])
      .then(([sessionPage, speakerList, trackList]) => {
        if (!active) return;
        setSessions(sessionPage.data);
        setSpeakers(speakerList);
        setTracks(trackList);
        setSessionForm((current) => ({
          ...initialSession,
          hall_id: halls.some((hall) => hall.id === current.hall_id) ? current.hall_id : "",
        }));
        setEditingSessionId("");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId, conferenceId, halls]);

  async function reloadProgram() {
    const [sessionPage, speakerList, trackList] = await Promise.all([
      getProgramSessions(organizationId, conferenceId),
      getConferenceSpeakers(organizationId, conferenceId),
      getProgramTracks(organizationId, conferenceId),
    ]);
    setSessions(sessionPage.data);
    setSpeakers(speakerList);
    setTracks(trackList);
  }

  async function handleSaveSession(event) {
    event.preventDefault();
    if (!endTimeIsValid(sessionForm.starts_at, sessionForm.ends_at)) {
      setError("The session end time must be after its start time.");
      setNotice("");
      return;
    }
    if (selectedConference?.starts_at && selectedConference?.ends_at) {
      const start = new Date(sessionForm.starts_at).getTime();
      const end = new Date(sessionForm.ends_at).getTime();
      const conferenceStart = new Date(selectedConference.starts_at).getTime();
      const conferenceEnd = new Date(selectedConference.ends_at).getTime();
      if (start < conferenceStart || end > conferenceEnd) {
        setError(`The session must be scheduled within the conference dates: ${formatSessionDate(selectedConference.starts_at, selectedConference.timezone)} to ${formatSessionDate(selectedConference.ends_at, selectedConference.timezone)}.`);
        setNotice("");
        return;
      }
    }
    setError("");
    setNotice("");
    setIsSaving(true);
    const details = {
      ...sessionForm,
      hall_id: sessionForm.hall_id || null,
      conference_track_id: sessionForm.conference_track_id || null,
      conference_topic_id: sessionForm.conference_topic_id || null,
      starts_at: toApiDate(sessionForm.starts_at),
      ends_at: toApiDate(sessionForm.ends_at),
    };

    try {
      if (editingSessionId) {
        await updateProgramSession(organizationId, conferenceId, editingSessionId, details);
        setNotice("Program session updated.");
      } else {
        await createProgramSession(organizationId, conferenceId, details);
        setNotice("Program session created.");
      }
      setSessionForm(initialSession);
      setEditingSessionId("");
      await reloadProgram();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateSpeaker(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSaving(true);
    try {
      const details = {
        ...speakerForm,
        email: speakerForm.email.trim() || null,
        affiliation: speakerForm.affiliation.trim() || null,
        bio: speakerForm.bio.trim() || null,
      };
      if (editingSpeakerId) {
        await updateConferenceSpeaker(organizationId, conferenceId, editingSpeakerId, details);
        setNotice("Speaker profile updated.");
      } else {
        await createConferenceSpeaker(organizationId, conferenceId, details);
        setNotice("Speaker profile added to this conference.");
      }
      setSpeakerForm(initialSpeaker);
      setEditingSpeakerId("");
      await reloadProgram();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveSession(session) {
    if (!window.confirm(`Archive “${session.title}”?`)) return;
    setError("");
    try {
      await archiveProgramSession(organizationId, conferenceId, session.id);
      setNotice("Program session archived.");
      await reloadProgram();
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  async function handleArchiveSpeaker(speaker) {
    if (!window.confirm(`Archive speaker profile for “${speaker.name}”?`)) return;
    setError("");
    try {
      await archiveConferenceSpeaker(organizationId, conferenceId, speaker.id);
      setNotice("Speaker profile archived.");
      if (editingSpeakerId === speaker.id) {
        setEditingSpeakerId("");
        setSpeakerForm(initialSpeaker);
      }
      await reloadProgram();
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  function editSpeaker(speaker) {
    setEditingSpeakerId(speaker.id);
    setSpeakerForm({
      name: speaker.name,
      email: speaker.email || "",
      affiliation: speaker.affiliation || "",
      bio: speaker.bio || "",
    });
  }

  function editSession(session) {
    setEditingSessionId(session.id);
    setSessionForm({
      title: session.title,
      description: session.description || "",
      conference_track_id: session.conference_track_id || "",
      conference_topic_id: session.conference_topic_id || "",
      session_type: session.session_type,
      status: session.status,
      hall_id: session.hall?.id || "",
      starts_at: toLocalDateTime(session.starts_at),
      ends_at: toLocalDateTime(session.ends_at),
      speaker_ids: session.speakers.map((speaker) => speaker.id),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="navbar-brand d-flex align-items-center gap-2" href="/admin">
          <span className="brand-mark"><AppIcon name="heart-pulse" /></span>
          <span>MedConf<span className="brand-dot">.</span></span>
        </Link>
        <Link className="btn btn-outline-secondary" href="/admin">Dashboard</Link>
      </header>
      <section className="workspace-content container">
        <div className="program-page-heading">
          <div>
            <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> SCIENTIFIC PROGRAM</p>
            <h1>Event program</h1>
            <p>Build the schedule: set up speakers, add sessions, then publish the program.</p>
          </div>
          <Link className="btn btn-outline-secondary" href={`/admin/speaker-applications?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Review speaker applications</Link>
        </div>
        <div className="program-context-bar">
            <div>
              <label className="form-label" htmlFor="program-organization">Event team</label>
              <select id="program-organization" className="form-select" value={organizationId} onChange={(event) => {
                setIsLoading(true);
                setError("");
                setOrganizationId(event.target.value);
                setConferenceId("");
                setConferences([]);
                setSessions([]);
                setSpeakers([]);
              }}>
                {organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="program-conference">Event</label>
              <select id="program-conference" className="form-select" value={conferenceId} onChange={(event) => {
                setIsLoading(true);
                setError("");
                setConferenceId(event.target.value);
              }}>
                {conferences.map((conference) => <option value={conference.id} key={conference.id}>{conference.name}</option>)}
              </select>
            </div>
        </div>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {conferenceId && selectedConference && (
          <div className="program-summary-grid" aria-label="Program summary">
            <article><span><AppIcon name="calendar-days" /></span><div><small>Sessions</small><strong>{sessions.length}</strong></div></article>
            <article><span><AppIcon name="heart-pulse" /></span><div><small>Speakers</small><strong>{speakers.length}</strong></div></article>
            <article><span><AppIcon name="calendar-check" /></span><div><small>Published</small><strong>{publishedSessions}</strong></div></article>
            <article><span><AppIcon name="building" /></span><div><small>Drafts</small><strong>{draftSessions}</strong></div></article>
          </div>
        )}
        {conferenceId && selectedConference && (
          <nav className="program-step-tabs" aria-label="Program setup steps">
            <button type="button" className={programStep === 1 ? "active" : ""} onClick={() => setProgramStep(1)}><span>1</span><div><strong>Speakers</strong><small>Add profiles and applications</small></div></button>
            <button type="button" className={programStep === 2 ? "active" : ""} onClick={() => setProgramStep(2)}><span>2</span><div><strong>Sessions</strong><small>Add time, room and session details</small></div></button>
            <button type="button" className={programStep === 3 ? "active" : ""} onClick={() => setProgramStep(3)}><span>3</span><div><strong>Schedule</strong><small>Review and publish the program</small></div></button>
          </nav>
        )}

        {organizations.length === 0 && !isLoading ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a program management workspace.</p></div></div>
        ) : !conferenceId && !isLoading ? (
          <div className="account-panel"><div><h2>No conferences available</h2><p>Create a conference before setting up its scientific program.</p><Link className="btn btn-primary" href="/admin/conferences">Manage conferences</Link></div></div>
        ) : (
          <div className="row g-4 align-items-start">
            <div className="col-lg-12">
              {programStep === 2 && (
              <form className="account-panel d-block program-session-form" onSubmit={handleSaveSession}>
                <div className="program-card-heading"><span>{editingSessionId ? "EDIT" : "NEW"}</span><div><h2>{editingSessionId ? "Edit session" : "Add session"}</h2><p>Set the time, room and speakers for one program item.</p></div></div>
                <div className="row g-3">
                  <div className="admin-form-section"><h3>1. Session details</h3><p>Name the talk or activity and choose its type.</p></div>
                  <div className="col-md-8">
                    <label className="form-label" htmlFor="session-title">Session title</label>
                    <input id="session-title" className="form-control" required maxLength={200} value={sessionForm.title} onChange={(event) => setSessionForm({ ...sessionForm, title: event.target.value })} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label" htmlFor="session-type">Session type</label>
                    <select id="session-type" className="form-select" value={sessionForm.session_type} onChange={(event) => setSessionForm({ ...sessionForm, session_type: event.target.value })}>
                      <option value="keynote">Keynote</option>
                      <option value="plenary">Plenary</option>
                      <option value="symposium">Symposium</option>
                      <option value="workshop">Workshop</option>
                      <option value="presentation">Presentation</option>
                      <option value="poster">Poster</option>
                      <option value="break">Break</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="session-track">Track — medical field (optional)</label>
                    <select id="session-track" className="form-select" value={sessionForm.conference_track_id} onChange={(event) => setSessionForm({ ...sessionForm, conference_track_id: event.target.value, conference_topic_id: "" })}><option value="">No track</option>{tracks.filter((track) => track.is_active || track.id === sessionForm.conference_track_id).map((track) => <option key={track.id} value={track.id}>{track.name}{!track.is_active ? " (Inactive — existing assignment)" : ""}</option>)}</select>
                    <Link className="small" href={`/admin/tracks?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Manage tracks & topics</Link>
                  </div>
                  <div className="col-md-6"><label className="form-label" htmlFor="session-topic">Topic — subject (optional)</label><select id="session-topic" className="form-select" value={sessionForm.conference_topic_id} disabled={!sessionForm.conference_track_id} onChange={(event) => setSessionForm({ ...sessionForm, conference_topic_id: event.target.value })}><option value="">No topic</option>{(tracks.find((track) => track.id === sessionForm.conference_track_id)?.topics || []).filter((topic) => topic.is_active || topic.id === sessionForm.conference_topic_id).map((topic) => <option key={topic.id} value={topic.id} disabled={!tracks.find((track) => track.id === sessionForm.conference_track_id)?.is_active && topic.id !== sessionForm.conference_topic_id}>{topic.name}{!topic.is_active ? " (Inactive — existing assignment)" : ""}</option>)}</select></div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="session-status">Visibility</label>
                    <select id="session-status" className="form-select" value={sessionForm.status} onChange={(event) => setSessionForm({ ...sessionForm, status: event.target.value })}>
                      <option value="draft">Draft — hidden from public</option>
                      <option value="published">Published</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="form-label" htmlFor="session-description">Description</label>
                    <textarea id="session-description" className="form-control" rows={3} maxLength={10000} value={sessionForm.description} onChange={(event) => setSessionForm({ ...sessionForm, description: event.target.value })} />
                  </div>
                  <div className="admin-form-section"><h3>2. Time &amp; location</h3><p>Keep the session inside the event dates. Rooms and speakers cannot be double-booked.</p></div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="session-start">Starts</label>
                    <input id="session-start" className="form-control" type="datetime-local" required min={selectedConference?.starts_at ? toLocalDateTime(selectedConference.starts_at) : undefined} max={selectedConference?.ends_at ? toLocalDateTime(selectedConference.ends_at) : undefined} value={sessionForm.starts_at} onChange={(event) => {
                      const startsAt = event.target.value;
                      setSessionForm((current) => ({
                        ...current,
                        starts_at: startsAt,
                        ends_at: current.ends_at && new Date(current.ends_at).getTime() > new Date(startsAt).getTime()
                          ? current.ends_at
                          : startsAt ? toLocalDateTime(new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString()) : "",
                      }));
                    }} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="session-end">Ends</label>
                    <input id="session-end" className="form-control" type="datetime-local" required min={sessionForm.starts_at ? toLocalDateTime(new Date(new Date(sessionForm.starts_at).getTime() + 60 * 1000).toISOString()) : selectedConference?.starts_at ? toLocalDateTime(selectedConference.starts_at) : undefined} max={selectedConference?.ends_at ? toLocalDateTime(selectedConference.ends_at) : undefined} value={sessionForm.ends_at} onChange={(event) => setSessionForm({ ...sessionForm, ends_at: event.target.value })} />
                  </div>
                  <div className="col-12">
                    <small className="text-secondary">Allowed range: {selectedConference?.starts_at ? formatSessionDate(selectedConference.starts_at, selectedConference.timezone) : "conference start"} to {selectedConference?.ends_at ? formatSessionDate(selectedConference.ends_at, selectedConference.timezone) : "conference end"} ({selectedConference?.timezone || "UTC"}).</small>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="session-hall">Room</label>
                    <select id="session-hall" className="form-select" value={sessionForm.hall_id} onChange={(event) => setSessionForm({ ...sessionForm, hall_id: event.target.value })}>
                      <option value="">Not assigned</option>
                      {halls.map((hall) => {
                        const overlapLabel = roomOverlapLabel(hall.id, sessions, sessionForm.starts_at, sessionForm.ends_at);
                        return <option value={hall.id} key={hall.id} disabled={Boolean(overlapLabel)}>{hall.name}{overlapLabel}</option>;
                      })}
                    </select>
                    {sessionForm.hall_id && roomOverlapLabel(sessionForm.hall_id, sessions, sessionForm.starts_at, sessionForm.ends_at) && <small className="d-block mt-1 text-danger">This room overlaps another session. Choose another room or move the session to a touching time (the previous session ends, then this session starts).</small>}
                    {!halls.length && <small className="d-block mt-1">
                      {!selectedConference?.venue
                        ? <><Link href="/admin/conferences">Assign a venue to this event</Link> first, then return here to add rooms.</>
                        : <><Link href="/admin/setup">Add halls to the assigned venue</Link> before assigning rooms.</>}
                    </small>}
                  </div>
                  <div className="col-md-6">
                    <fieldset className="speaker-picker">
                      <legend className="form-label">Speakers (optional)</legend>
                      {speakers.length === 0 ? <div className="program-inline-empty"><strong>No speaker profiles yet</strong><p>Add a profile using the speaker form, then return to assign it.</p></div> : speakers.map((speaker) => (
                        <label className="speaker-choice" key={speaker.id}>
                          <input type="checkbox" className="form-check-input" checked={sessionForm.speaker_ids.includes(speaker.id)} onChange={(event) => setSessionForm({
                            ...sessionForm,
                            speaker_ids: event.target.checked ? [...sessionForm.speaker_ids, speaker.id] : sessionForm.speaker_ids.filter((id) => id !== speaker.id),
                          })} />
                          {speaker.name}
                        </label>
                      ))}
                    </fieldset>
                  </div>
                </div>
                <div className="d-flex gap-2 mt-3">
                  <button className="btn btn-primary" type="submit" disabled={isSaving || isLoading}>{isSaving ? "Saving..." : editingSessionId ? "Save session" : "Create session"}</button>
                  {editingSessionId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingSessionId(""); setSessionForm(initialSession); }}>Cancel edit</button>}
                </div>
              </form>
              )}

              {programStep === 3 && (
              <section className="mt-4">
                <div className="program-section-heading"><div><span className="eyebrow">PROGRAM TIMELINE</span><h2>Scheduled sessions</h2></div><span className="role-tag">{sessions.length} total</span></div>
                {isLoading ? <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading program...</p></div> : sessions.length === 0 ? (
                  <div className="account-panel"><div><h2>No sessions scheduled</h2><p>Create a draft session, then publish it when the details are ready.</p></div></div>
                ) : (
                  <div className="d-grid gap-3">
                    {sessions.map((session) => (
                      <article className="program-session-card" key={session.id}>
                        <div className="d-flex justify-content-between gap-3">
                          <div>
                            <span className="role-tag">{session.status} · {session.session_type.replaceAll("_", " ")}</span>
                            <h3 className="h5 mt-2">{session.title}</h3>
                            <p className="small text-secondary mb-1">{formatSessionDate(session.starts_at, selectedConference?.timezone)} – {formatSessionDate(session.ends_at, selectedConference?.timezone)}</p>
                            <p className="small text-secondary">{session.track || "No track"}{session.topic ? ` / ${session.topic.name}` : ""} · {session.hall?.name || "Room not assigned"}</p>
                          </div>
                          <div className="d-flex gap-2 align-items-start">
                            <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => editSession(session)}>Edit</button>
                            <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => handleArchiveSession(session)}>Archive</button>
                          </div>
                        </div>
                        <p>{session.description}</p>
                        <div className="d-flex flex-wrap gap-2">{session.speakers.map((speaker) => <span className="role-tag" key={speaker.id}>{speaker.name}</span>)}</div>
                        {session.faculty?.map((person) => <p className="small mb-0" key={person.kind}>{person.kind}: {person.name}</p>)}
                      </article>
                    ))}
                  </div>
                )}
              </section>
              )}
            </div>

            {programStep === 1 && (
            <aside className="col-lg-12 program-speaker-workspace">
              <form className="account-panel d-block program-speaker-form" onSubmit={handleCreateSpeaker}>
                <div className="program-card-heading"><span>{editingSpeakerId ? "EDIT" : "NEW"}</span><div><h2>{editingSpeakerId ? "Edit speaker" : "Add speaker"}</h2><p>Speaker profiles are used across assigned sessions.</p></div></div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="speaker-name">Name</label>
                  <input id="speaker-name" className="form-control" required maxLength={150} value={speakerForm.name} onChange={(event) => setSpeakerForm({ ...speakerForm, name: event.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="speaker-email">Email (private)</label>
                  <input id="speaker-email" className="form-control" type="email" maxLength={254} value={speakerForm.email} onChange={(event) => setSpeakerForm({ ...speakerForm, email: event.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="speaker-affiliation">Affiliation</label>
                  <input id="speaker-affiliation" className="form-control" maxLength={180} value={speakerForm.affiliation} onChange={(event) => setSpeakerForm({ ...speakerForm, affiliation: event.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="speaker-bio">Biography</label>
                  <textarea id="speaker-bio" className="form-control" rows={4} maxLength={5000} value={speakerForm.bio} onChange={(event) => setSpeakerForm({ ...speakerForm, bio: event.target.value })} />
                </div>
                <div className="d-flex gap-2">
                  <button className="btn btn-outline-secondary" type="submit" disabled={isSaving || isLoading}>{editingSpeakerId ? "Save speaker" : "Add speaker"}</button>
                  {editingSpeakerId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingSpeakerId(""); setSpeakerForm(initialSpeaker); }}>Cancel</button>}
                </div>
              </form>

              <section className="program-speaker-roster">
                <div className="program-roster-heading"><span>Roster</span><h2>Speaker roster</h2></div>
                {speakers.length === 0 ? <p className="text-secondary">Add speakers to assign them to program sessions.</p> : (
                  <div className="d-grid gap-2">
                    {speakers.map((speaker) => (
                      <div className="account-panel" key={speaker.id}>
                        <div>
                          <strong>{speaker.name}</strong>
                          <p className="small text-secondary mb-0">{speaker.affiliation || "Affiliation not set"}</p>
                        </div>
                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => editSpeaker(speaker)}>Edit</button>
                          <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => handleArchiveSpeaker(speaker)} aria-label={`Archive ${speaker.name}`}>Archive</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </aside>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
