"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getOrganizations } from "@/services/conferences";
import { getProgramSessions } from "@/services/program";
import { api } from "@/services/api";
import { eventPath, getAllRecords, teamPath } from "@/services/admin-events";
import { selectAdminScope } from "@/services/admin-scope-selection";
import {
  createStaffAssignment,
  getStaffAssignments,
  revokeStaffAssignment,
} from "@/services/staff";

const initialForm = {
  email: "",
  duty: "check_in",
  gate: "",
  area: "",
  conference_session_id: "",
};

const dutyLabels = {
  check_in: "Gate check-in",
  session_support: "Session support",
  general: "General event support",
};

export default function StaffAdminPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [sessions, setSessions] = useState([]);
  const [gates, setGates] = useState([]);
  const [gatesConfigured, setGatesConfigured] = useState(false);
  const [loadedFor, setLoadedFor] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [detailsAttempt, setDetailsAttempt] = useState(0);
  const [activeTab, setActiveTab] = useState("assign");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [dutyFilter, setDutyFilter] = useState("all");
  const [revokeId, setRevokeId] = useState("");

  useEffect(() => {
    let active = true;
    let hasOrganization = false;
    getCurrentUser()
      .then(() => getOrganizations())
      .then((result) => {
        if (!active) return;
        setOrganizations(result);
        const query = new URLSearchParams(window.location.search);
        const requestedTeam = query.get("organizationId");
        const incomplete = query.get("conferenceId") && !requestedTeam;
        const selectedTeam = incomplete ? "" : selectAdminScope(result, requestedTeam, true);
        hasOrganization = Boolean(selectedTeam);
        if (incomplete || (requestedTeam && !selectedTeam)) setError("The requested event team is unavailable. Select an accessible team to continue.");
        setOrganizationId(selectedTeam);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active && !hasOrganization) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!organizationId) return undefined;
    let active = true;
    getAllRecords(`${teamPath(organizationId)}/conferences`)
      .then((events) => {
        if (!active) return;
        setConferences(events);
        const query = new URLSearchParams(window.location.search);
        const requestedEvent = query.get("organizationId") === organizationId ? query.get("conferenceId") : null;
        const selectedEvent = selectAdminScope(events, requestedEvent, true);
        if (requestedEvent && !selectedEvent) setError("The requested event is unavailable in this team. Select an event to continue.");
        setConferenceId(selectedEvent);
        if (!selectedEvent) setIsLoading(false);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(getApiError(requestError));
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;
    let active = true;
    Promise.all([
      getStaffAssignments(organizationId, conferenceId, true),
      getProgramSessions(organizationId, conferenceId),
      api.get(`${eventPath(organizationId, conferenceId)}/gates`),
    ])
      .then(([staff, sessionPage, gateResponse]) => {
        if (!active) return;
        setAssignments(staff);
        setSessions(sessionPage.data);
        setGates(gateResponse.data.data);
        setGatesConfigured(gateResponse.data.configured);
        setLoadedFor(`${organizationId}:${conferenceId}`);
        setForm(initialForm);
        setError("");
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
  }, [organizationId, conferenceId, detailsAttempt]);

  async function reload() {
    setAssignments(await getStaffAssignments(organizationId, conferenceId, true));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSaving(true);
    const details = {
      email: form.email.trim(),
      duty: form.duty,
      area: form.area.trim() || null,
      gate: form.duty === "check_in" ? form.gate.trim() : null,
      conference_session_id: form.duty === "session_support" ? form.conference_session_id : null,
    };
    try {
      const assignment = await createStaffAssignment(organizationId, conferenceId, details);
      setNotice(`${assignment.staff.name} assigned to ${dutyLabels[assignment.duty].toLowerCase()}.`);
      setForm(initialForm);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRevoke(assignment) {
    setError("");
    setNotice("");
    setSavingId(assignment.id);
    try {
      await revokeStaffAssignment(organizationId, conferenceId, assignment.id);
      setNotice("Staff assignment revoked.");
      setRevokeId("");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  const activeAssignments = assignments.filter((assignment) => !assignment.revoked_at);
  const revokedAssignments = assignments.filter((assignment) => assignment.revoked_at);
  const dutyCounts = {
    check_in: activeAssignments.filter((item) => item.duty === "check_in").length,
    session_support: activeAssignments.filter((item) => item.duty === "session_support").length,
    general: activeAssignments.filter((item) => item.duty === "general").length,
  };
  const term = assignmentSearch.trim().toLowerCase();
  const visibleAssignments = activeAssignments.filter((assignment) =>
    (dutyFilter === "all" || assignment.duty === dutyFilter)
    && (!term || [assignment.staff.name, assignment.staff.email, assignment.gate, assignment.area, assignment.session?.title]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(term)))
  );

  return (
      <section>
        <header className="staff-page-heading">
          <div><span className="eyebrow">On-site operations</span><h1>Staff duties</h1><p>Assign registered accounts to gates, sessions or event support.</p></div>
          <span className="role-tag">{conferences.find((conference) => conference.id === conferenceId)?.name || "Select an event"}</span>
        </header>
        <div className="staff-event-scope">
          <label>Event team<select id="staff-organization" className="form-select mt-2" value={organizationId} disabled={isSaving || Boolean(savingId)} onChange={(event) => { setIsLoading(true); setError(""); setNotice(""); setOrganizationId(event.target.value); setConferenceId(""); setConferences([]); setAssignments([]); setSessions([]); setLoadedFor(""); }}>
            {!organizationId && <option value="">Select an event team</option>}
            {organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}
          </select></label>
          <label>Event<select id="staff-conference" className="form-select mt-2" value={conferenceId} disabled={isSaving || Boolean(savingId)} onChange={(event) => { setIsLoading(true); setError(""); setNotice(""); setConferenceId(event.target.value); setAssignments([]); setSessions([]); setLoadedFor(""); }}>
            {!conferenceId && <option value="">Select an event</option>}
            {conferences.map((conference) => <option value={conference.id} key={conference.id}>{conference.name}</option>)}
          </select></label>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading staff workspace...</p></div>
        ) : organizations.length === 0 ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a staff management workspace.</p></div></div>
        ) : !organizationId || !conferenceId ? (
          <div className="account-panel"><div><h2>Select an event</h2><p>Choose an accessible event team and event before assigning staff.</p></div></div>
        ) : loadedFor !== `${organizationId}:${conferenceId}` ? (
          <div className="account-panel"><div><h2>Staff details could not be loaded</h2><button className="btn btn-outline-secondary" type="button" onClick={() => { setError(""); setIsLoading(true); setDetailsAttempt((value) => value + 1); }}>Try again</button></div></div>
        ) : (
          <>
            <div className="staff-summary">
              <article><span>01</span><div><small>Gate staff</small><strong>{dutyCounts.check_in}</strong></div></article>
              <article><span>02</span><div><small>Session staff</small><strong>{dutyCounts.session_support}</strong></div></article>
              <article><span>03</span><div><small>General staff</small><strong>{dutyCounts.general}</strong></div></article>
              <article><span>04</span><div><small>Revoked</small><strong>{revokedAssignments.length}</strong></div></article>
            </div>
            <nav className="staff-tabs" aria-label="Staff sections">
              <button type="button" className={activeTab === "assign" ? "active" : ""} aria-current={activeTab === "assign" ? "page" : undefined} onClick={() => setActiveTab("assign")}><span>1</span>Assign staff</button>
              <button type="button" className={activeTab === "active" ? "active" : ""} aria-current={activeTab === "active" ? "page" : undefined} onClick={() => setActiveTab("active")}><span>2</span>Active team <b>{activeAssignments.length}</b></button>
              <button type="button" className={activeTab === "history" ? "active" : ""} aria-current={activeTab === "history" ? "page" : undefined} onClick={() => setActiveTab("history")}><span>3</span>Assignment history</button>
            </nav>
            {activeTab === "assign" && <div className="staff-assign-layout">
              <form className="account-panel d-block staff-assign-form" onSubmit={handleSubmit}>
                <div className="staff-section-heading"><div><span className="eyebrow">Registered account</span><h2>Assign a staff member</h2></div></div>
                <p className="staff-explanation">The person must already have a platform account. Their existing roles remain separate; this assignment adds event-duty access only.</p>
                <label className="d-block mb-3">Registered account email<input id="staff-email" className="form-control mt-2" type="email" required maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="staff@example.com" /></label>
                <label className="d-block mb-3">Duty<select id="staff-duty" className="form-select mt-2" value={form.duty} onChange={(event) => setForm({ ...form, duty: event.target.value, area: "", gate: "", conference_session_id: "" })}><option value="check_in">Gate check-in</option><option value="session_support">Session support</option><option value="general">General event support</option></select></label>
                {form.duty === "check_in" && <label className="d-block mb-3">Assigned gate{gatesConfigured ? <select id="staff-gate" className="form-select mt-2" required value={form.gate} onChange={(event) => setForm({ ...form, gate: event.target.value })}><option value="">Choose an open gate</option>{gates.filter((gate) => gate.is_active).map((gate) => <option key={gate.id} value={gate.name}>{gate.name}</option>)}</select> : <input id="staff-gate" className="form-control mt-2" required maxLength={120} value={form.gate} onChange={(event) => setForm({ ...form, gate: event.target.value })} placeholder="Example: Main entrance" />}</label>}
                {form.duty === "session_support" && <label className="d-block mb-3">Event session<select id="staff-session" className="form-select mt-2" required value={form.conference_session_id} onChange={(event) => setForm({ ...form, conference_session_id: event.target.value })}><option value="">Select a session</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.title} · {new Date(session.starts_at).toLocaleString()}</option>)}</select>{sessions.length === 0 && <p className="small mt-2 text-secondary">Create a program session before assigning session support.</p>}</label>}
                {form.duty === "general" && <label className="d-block mb-3">Assigned area or task<input id="staff-area" className="form-control mt-2" required maxLength={180} value={form.area} onChange={(event) => setForm({ ...form, area: event.target.value })} placeholder="Example: Registration desk" /></label>}
                <button className="btn btn-primary" type="submit" disabled={isSaving || Boolean(savingId) || (form.duty === "session_support" && sessions.length === 0)}>Assign staff member</button>
              </form>
              <aside className="account-panel d-block staff-duty-guide"><span className="eyebrow">Choose the exact duty</span><ol><li><strong>Gate check-in</strong><p>Scanner access only for the selected gate.</p></li><li><strong>Session support</strong><p>Assigned access for one event session.</p></li><li><strong>General support</strong><p>Named area or task without automatic scanner access.</p></li></ol></aside>
            </div>}
            {activeTab === "active" && <section className="staff-team-section">
              <div className="staff-section-heading"><div><span className="eyebrow">Current team</span><h2>Active assignments</h2></div><span className="role-tag">{visibleAssignments.length} shown</span></div>
              <div className="staff-filter-bar"><label>Search staff<input className="form-control mt-1" value={assignmentSearch} onChange={(event) => setAssignmentSearch(event.target.value)} placeholder="Name, email, gate or session" /></label><label>Duty<select className="form-select mt-1" value={dutyFilter} onChange={(event) => setDutyFilter(event.target.value)}><option value="all">All duties</option><option value="check_in">Gate check-in</option><option value="session_support">Session support</option><option value="general">General support</option></select></label></div>
              {!activeAssignments.length ? <div className="account-panel d-block staff-empty"><h3>No staff assigned yet</h3><p>Assign a registered account from the first tab.</p></div> : !visibleAssignments.length ? <div className="account-panel d-block staff-empty"><h3>No matching assignments</h3><p>Change the search or duty filter.</p></div> : <div className="staff-list">{visibleAssignments.map((assignment) => <article className="account-panel d-block staff-card" key={assignment.id}><div className="staff-card-heading"><div><span className="role-tag">{dutyLabels[assignment.duty]}</span><h3>{assignment.staff.name}</h3><p>{assignment.staff.email}</p></div>{revokeId === assignment.id ? <div className="staff-revoke-confirm"><span>Revoke this duty?</span><div><button className="btn btn-sm btn-outline-danger" type="button" disabled={Boolean(savingId)} onClick={() => handleRevoke(assignment)}>Confirm revoke</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setRevokeId("")}>Cancel</button></div></div> : <button className="btn btn-sm btn-outline-danger" type="button" disabled={isSaving || Boolean(savingId)} onClick={() => setRevokeId(assignment.id)}>Revoke</button>}</div><div className="staff-assignment-detail">{assignment.gate && <p><strong>Gate</strong>{assignment.gate}</p>}{assignment.session && <p><strong>Session</strong>{assignment.session.title}</p>}{assignment.area && <p><strong>Area/task</strong>{assignment.area}</p>}</div></article>)}</div>}
            </section>}
            {activeTab === "history" && <section className="staff-history-section"><div className="staff-section-heading"><div><span className="eyebrow">Past duties</span><h2>Revoked assignments</h2></div><span className="role-tag">{revokedAssignments.length} total</span></div>{!revokedAssignments.length ? <div className="account-panel d-block staff-empty"><h3>No revoked assignments</h3><p>Revoked staff duties and their history will appear here.</p></div> : <div className="staff-history-list">{revokedAssignments.map((assignment) => <article className="account-panel d-block staff-history-card" key={assignment.id}><div><span className="role-tag status-cancelled">{dutyLabels[assignment.duty]}</span><h3>{assignment.staff.name}</h3><p>{assignment.staff.email}</p></div><small>Revoked {new Date(assignment.revoked_at).toLocaleString()}</small></article>)}</div>}</section>}
          </>
        )}
      </section>
  );
}
