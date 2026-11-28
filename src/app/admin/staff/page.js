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
    if (!window.confirm(`Revoke ${assignment.staff.name}'s ${dutyLabels[assignment.duty].toLowerCase()} assignment?`)) return;
    setError("");
    setNotice("");
    setSavingId(assignment.id);
    try {
      await revokeStaffAssignment(organizationId, conferenceId, assignment.id);
      setNotice("Staff assignment revoked.");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  const activeAssignments = assignments.filter((assignment) => !assignment.revoked_at);
  const revokedAssignments = assignments.filter((assignment) => assignment.revoked_at);

  return (
      <section>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <span className="eyebrow">ON-SITE OPERATIONS</span>
            <h1>Assign staff duties</h1>
            <p className="text-secondary mb-0">Assign registered accounts to conference gates, sessions, or event support.</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <div>
              <label className="form-label" htmlFor="staff-organization">Event team</label>
              <select id="staff-organization" className="form-select" value={organizationId} disabled={isSaving || Boolean(savingId)} onChange={(event) => {
                setIsLoading(true);
                setError("");
                setNotice("");
                setOrganizationId(event.target.value);
                setConferenceId("");
                setConferences([]);
                setAssignments([]);
                setSessions([]);
                setLoadedFor("");
              }}>
                {!organizationId && <option value="">Select an event team</option>}
                {organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="staff-conference">Event</label>
              <select id="staff-conference" className="form-select" value={conferenceId} disabled={isSaving || Boolean(savingId)} onChange={(event) => {
                setIsLoading(true);
                setError("");
                setNotice("");
                setConferenceId(event.target.value);
                setAssignments([]);
                setSessions([]);
                setLoadedFor("");
              }}>
                {!conferenceId && <option value="">Select an event</option>}
                {conferences.map((conference) => <option value={conference.id} key={conference.id}>{conference.name}</option>)}
              </select>
            </div>
          </div>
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
            <section className="account-panel d-block mb-4">
              <h2 className="h4">Assign a staff member</h2>
              <p className="text-secondary">The person must already have an account. Assigning them adds the staff/volunteer role to this organization; an existing different organization role is never replaced.</p>
              <form className="row g-3 mt-1" onSubmit={handleSubmit}>
                <div className="admin-form-section"><h3>1. Choose a person &amp; duty</h3><p>Use the email from their registered account. The fields change to match the selected duty.</p></div>
                <div className="col-md-5">
                  <label className="form-label" htmlFor="staff-email">Registered account email</label>
                  <input id="staff-email" className="form-control" type="email" required maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="staff-duty">Duty</label>
                  <select id="staff-duty" className="form-select" value={form.duty} onChange={(event) => setForm({ ...form, duty: event.target.value, area: "", gate: "", conference_session_id: "" })}>
                    <option value="check_in">Gate check-in</option>
                    <option value="session_support">Session support</option>
                    <option value="general">General event support</option>
                  </select>
                </div>
                {form.duty === "check_in" && <div className="col-md-4"><label className="form-label" htmlFor="staff-gate">Assigned gate</label>{gatesConfigured ? <select id="staff-gate" className="form-select" required value={form.gate} onChange={(event) => setForm({ ...form, gate: event.target.value })}><option value="">Choose an open gate</option>{gates.filter((gate) => gate.is_active).map((gate) => <option key={gate.id} value={gate.name}>{gate.name}</option>)}</select> : <input id="staff-gate" className="form-control" required maxLength={120} value={form.gate} onChange={(event) => setForm({ ...form, gate: event.target.value })} placeholder="e.g. Main entrance" />}</div>}
                {form.duty === "session_support" && (
                  <div className="col-md-7">
                    <label className="form-label" htmlFor="staff-session">Event session</label>
                    <select id="staff-session" className="form-select" required value={form.conference_session_id} onChange={(event) => setForm({ ...form, conference_session_id: event.target.value })}>
                      <option value="">Select a session</option>
                      {sessions.map((session) => <option key={session.id} value={session.id}>{session.title} · {new Date(session.starts_at).toLocaleString()}</option>)}
                    </select>
                  </div>
                )}
                {form.duty === "general" && <div className="col-md-7"><label className="form-label" htmlFor="staff-area">Assigned area or task</label><input id="staff-area" className="form-control" required maxLength={180} value={form.area} onChange={(event) => setForm({ ...form, area: event.target.value })} placeholder="e.g. Registration desk" /></div>}
                <div className="col-12"><button className="btn btn-primary" type="submit" disabled={isSaving || Boolean(savingId) || loadedFor !== `${organizationId}:${conferenceId}` || (form.duty === "session_support" && sessions.length === 0) || (form.duty === "check_in" && gatesConfigured && !gates.some((gate) => gate.is_active && gate.name === form.gate))}>{isSaving ? "Assigning..." : "Assign staff"}</button></div>
                {form.duty === "session_support" && sessions.length === 0 && <div className="col-12"><p className="small text-warning mb-0">Create a program session before assigning session support.</p></div>}
              </form>
            </section>

            <section className="account-panel d-block">
              <h2 className="h4">Active assignments</h2>
              {activeAssignments.length === 0 ? <p className="text-secondary mb-0">No staff assignments for this conference.</p> : (
                <div className="d-grid gap-3">
                  {activeAssignments.map((assignment) => (
                    <article className="border rounded-3 p-3" key={assignment.id}>
                      <div className="d-flex flex-wrap justify-content-between gap-3">
                        <div>
                          <span className="role-tag">{dutyLabels[assignment.duty]}</span>
                          <h3 className="h5 mt-2 mb-1">{assignment.staff.name}</h3>
                          <p className="text-secondary mb-1">{assignment.staff.email}</p>
                          {assignment.gate && <p className="mb-1"><strong>Gate:</strong> {assignment.gate}</p>}
                          {assignment.session && <p className="mb-1"><strong>Session:</strong> {assignment.session.title}</p>}
                          {assignment.area && <p className="mb-0"><strong>Area:</strong> {assignment.area}</p>}
                        </div>
                        <button className="btn btn-sm btn-outline-danger align-self-start" type="button" disabled={isSaving || Boolean(savingId)} onClick={() => handleRevoke(assignment)}>Revoke assignment</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {revokedAssignments.length > 0 && <details className="mt-4"><summary className="fw-semibold">Revoked assignments ({revokedAssignments.length})</summary><div className="d-grid gap-2 mt-3">{revokedAssignments.map((assignment) => <div className="border-top pt-2" key={assignment.id}>{assignment.staff.name} · {dutyLabels[assignment.duty]} · Revoked {new Date(assignment.revoked_at).toLocaleDateString()}</div>)}</div></details>}
            </section>
          </>
        )}
      </section>
  );
}
