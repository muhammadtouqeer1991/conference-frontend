"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import EventDashboardShell from "@/components/EventDashboardShell";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { eventPath, getAllRecords } from "@/services/admin-events";
import { formatCredits } from "@/services/certificate-input";
import { selectSession } from "@/services/session-selection";
import { hasStaffDuties } from "@/services/workspace";

export default function SessionAttendancePage() {
  const scope = useAdminEventScope(true);
  const [saving, setSaving] = useState(false);
  const isStaff = scope.user?.organizations?.some((team) => team.id === scope.teamId && team.role === "staff-volunteer");
  const content = <SessionAttendanceWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} saving={saving} setSaving={setSaving} />;

  return <EventDashboardShell superAdmin={!isStaff} personal={isStaff} disabled={saving} preserveSearch footerText="Only authorized event staff may record session attendance.">
    {isStaff ? content : <div className="super-admin-layout"><AdminWorkspaceSidebar section="attendance" disabled={saving} /><div className="super-admin-main event-management-workspace">{content}</div></div>}
  </EventDashboardShell>;
}

function SessionAttendanceWorkspace({ scope, saving, setSaving }) {
  const router = useRouter();
  const [sessions, setSessions] = useState(null);
  const [sessionId, setSessionId] = useState("");
  const [selectionError, setSelectionError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [token, setToken] = useState("");
  const [action, setAction] = useState("check-in");
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [reportAttempt, setReportAttempt] = useState(0);
  const input = useRef(null);
  const selectedRef = useRef("");
  const initializedRef = useRef(false);
  const canView = Boolean(scope.teamId && scope.eventId && scope.can("conferences.view"));
  const canScan = canView && scope.can("attendance.scan");
  const canReport = canView && scope.can("reports.view");

  useEffect(() => {
    if (!canScan && !canReport) return;
    let active = true;
    api.get(`${eventPath(scope.teamId, scope.eventId)}/attendance/sessions`).then(({ data }) => {
      if (!active) return;
      const requested = scope.requestedScope?.teamId === scope.teamId && scope.requestedScope?.eventId === scope.eventId
        ? scope.requestedScope.sessionId : null;
      const selection = selectSession(data.data, requested, selectedRef.current, initializedRef.current);
      initializedRef.current = true;
      selectedRef.current = selection.id;
      setSessionId(selection.id);
      setSelectionError(selection.unavailable ? "The requested or selected session is unavailable. Select an available session or return to your duties." : "");
      setSessions(data.data);
      setLoadError("");
    }).catch((failure) => {
      if (!active) return;
      if (failure.response?.status === 401) router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
      else { setSessions(null); setLoadError(getApiError(failure)); }
    });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, scope.requestedScope, canScan, canReport, revision, loadAttempt, router]);

  useEffect(() => {
    if (!sessionId || !canReport || !sessions) return;
    let active = true;
    getAllRecords(`${eventPath(scope.teamId, scope.eventId)}/sessions/${encodeURIComponent(sessionId)}/attendance`)
      .then((rows) => { if (active) setReport({ sessionId, revision, attempt: reportAttempt, rows }); })
      .catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 401) router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
        else setReport({ sessionId, revision, attempt: reportAttempt, error: getApiError(failure) });
      });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, sessionId, canReport, sessions, revision, reportAttempt, router]);

  async function scan(event) {
    event.preventDefault();
    if (!canScan || !sessions?.some((item) => item.id === sessionId) || saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await api.post(`${eventPath(scope.teamId, scope.eventId)}/sessions/${encodeURIComponent(sessionId)}/${action}`, { token: token.trim() });
      const result = response.data.data;
      setNotice(action === "check-in" ? `${result.attendee_name} entered this session.` : `${result.attendee_name} exited. ${result.duration_seconds === null ? "Legacy entry: duration cannot be verified." : `${Math.floor(result.duration_seconds / 60)} minutes counted.`} ${result.attendance_completed ? "Attendance completed." : "Attendance incomplete — no session credits."}`);
      setToken("");
      setRevision((value) => value + 1);
    } catch (failure) {
      if (failure.response?.status === 401) router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
      else setError(failure.response ? getApiError(failure) : "The scan could not be confirmed. If the connection failed after submission, ask the organizing team to check before trying again.");
    } finally {
      setSaving(false);
      input.current?.focus();
    }
  }

  const session = sessions?.find((item) => item.id === sessionId);
  const currentReport = report?.sessionId === sessionId && report.revision === revision && report.attempt === reportAttempt ? report : null;
  return <section>
    <div className="super-admin-page-heading flex-wrap"><div>
      <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Session attendance</p>
      <h1>Session attendance</h1>
      <p>After gate entry, scan the attendee&apos;s pass at session entry and again at exit.</p>
    </div>
      {hasStaffDuties(scope.user) && <Link className="btn btn-outline-secondary" aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }} href="/my-staff-assignments">My event duties</Link>}
      {scope.teamId && scope.eventId && scope.can("certificates.manage") && <Link className="btn btn-outline-secondary" aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }} href={`/admin/certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Review certificates</Link>}
    </div>
    <AdminEventScope scope={scope} disabled={saving} />
    {scope.teamId && !scope.loading && !scope.can("conferences.view") && <div className="alert alert-warning" role="alert">You need View events permission for this team.</div>}
    {scope.teamId && !scope.loading && scope.can("conferences.view") && !scope.can("attendance.scan") && !scope.can("reports.view") && <div className="alert alert-warning" role="alert">You need Scan attendance or View reports permission for this team.</div>}
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}
    {(canScan || canReport) && <>
      {loadError ? <div className="alert alert-danger" role="alert">{loadError}<button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setLoadError(""); setLoadAttempt((value) => value + 1); }}>Retry sessions</button></div>
        : !sessions ? <p role="status">Loading sessions...</p> : <>
          {selectionError && <div className="alert alert-warning" role="alert">{selectionError}</div>}
          {!sessions.length ? <div className="account-panel"><p className="mb-0">No sessions are available. Staff need an active session-support assignment.</p></div> : <>
            <label className="d-block mb-3">Session<select className="form-select mt-2" value={sessionId} disabled={saving} onChange={(event) => {
              selectedRef.current = event.target.value;
              setSessionId(event.target.value); setSelectionError(""); setToken(""); setError(""); setNotice("");
            }}>
              {!sessionId && <option value="">Select a session</option>}
              {sessions.map((item) => <option key={item.id} value={item.id}>{item.title} ({item.status})</option>)}
            </select></label>
            {session && <>
              <div className="account-panel d-block mb-4">
                <h2 className="h5">{session.title}</h2>
                <p className="mb-1">{new Date(session.starts_at).toLocaleString()} to {new Date(session.ends_at).toLocaleString()} · {session.hall?.name || "No hall assigned"}</p>
                <p className="text-secondary mb-0">{session.check_ins_count} entries · {session.on_site_count} inside{session.hall?.capacity ? ` of ${session.hall.capacity} seats` : ""} · {formatCredits(session.credit_hundredths || 0)} configured credits · minimum {session.minimum_attendance_percent}% attendance</p>
              </div>
              {canScan && <div className="row g-4 align-items-start mb-4">
                <div className="col-lg-7"><form className="account-panel d-block" onSubmit={scan}>
                  <h2 className="h5">Record session attendance</h2>
                  <label className="d-block mb-3">Scan action<select className="form-select mt-1" value={action} disabled={saving} onChange={(event) => { setAction(event.target.value); setToken(""); setError(""); setNotice(""); }}>
                    <option value="check-in">Session entry</option><option value="check-out">Session exit</option>
                  </select></label>
                  <label className="d-block">Pass QR code / pass code<input ref={input} className="form-control form-control-lg font-monospace mt-2" required minLength={64} maxLength={64} pattern="[A-Za-z0-9]{64}" autoComplete="off" value={token} disabled={saving} onChange={(event) => { setToken(event.target.value); setNotice(""); setError(""); }} placeholder="Scan QR or enter 64-character code" /></label>
                  <button className="btn btn-primary mt-3" disabled={saving}>{saving ? "Checking pass..." : `Confirm session ${action === "check-in" ? "entry" : "exit"}`}</button>
                </form></div>
                <div className="col-lg-5"><div className="account-panel d-block"><h2 className="h5">Before scanning</h2><p className="mb-0">Use a keyboard-style QR scanner or enter the code manually. Both entry and exit are needed for verified duration. Each attendee can enter this session once.</p></div></div>
              </div>}
              {canReport && <section className="account-panel d-block"><h2 className="h5">Session attendance report</h2>
                {!currentReport ? <p role="status">Loading attendance report...</p> : currentReport.error ? <div className="alert alert-danger" role="alert">{currentReport.error}<button type="button" className="btn btn-outline-secondary ms-2" onClick={() => setReportAttempt((value) => value + 1)}>Retry report</button></div> : !currentReport.rows.length ? <p>No entries recorded for this session.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Attendee</th><th>Registration</th><th>Entry time</th><th>Exit time</th><th>Duration</th><th>Completion</th><th>Credit points</th></tr></thead><tbody>{currentReport.rows.map((entry) => <tr key={entry.id}><td>{entry.attendee_name}</td><td>{entry.registration_number}</td><td>{new Date(entry.checked_in_at).toLocaleString()}</td><td>{entry.checked_out_at ? new Date(entry.checked_out_at).toLocaleString() : "Not exited"}</td><td>{entry.duration_seconds === null ? "Unverified" : `${Math.floor(entry.duration_seconds / 60)}m ${entry.duration_seconds % 60}s`}</td><td>{entry.attendance_completed ? "Completed" : "Incomplete"}</td><td>{formatCredits(entry.earned_credit_hundredths)}</td></tr>)}</tbody></table></div>}
              </section>}
            </>}
          </>}
        </>}
    </>}
  </section>;
}
