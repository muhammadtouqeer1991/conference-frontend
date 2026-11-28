"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import EventDashboardShell from "@/components/EventDashboardShell";
import { api } from "@/services/api";
import { eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { selectRequestedGate } from "@/services/gate-selection";
import { checkInConferencePass } from "@/services/registrations";
import { hasStaffDuties } from "@/services/workspace";

export default function AttendancePage() {
  const scope = useAdminEventScope(true);
  const [submitting, setSubmitting] = useState(false);
  const isStaff = scope.user?.organizations?.some((team) => team.id === scope.teamId && team.role === "staff-volunteer");
  const content = <AttendanceWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} submitting={submitting} setSubmitting={setSubmitting} />;

  return <EventDashboardShell superAdmin={!isStaff} personal={isStaff} disabled={submitting} preserveSearch footerText="Only authorized event staff may record entry.">
    {isStaff ? content : <div className="super-admin-layout"><AdminWorkspaceSidebar section="attendance" disabled={submitting} /><div className="super-admin-main event-management-workspace">{content}</div></div>}
  </EventDashboardShell>;
}

function AttendanceWorkspace({ scope, submitting, setSubmitting }) {
  const router = useRouter();
  const [gateData, setGateData] = useState(null);
  const [gate, setGate] = useState("");
  const [gateError, setGateError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState("");
  const [lastCheckIn, setLastCheckIn] = useState(null);
  const [error, setError] = useState("");
  const tokenInput = useRef(null);
  const canScan = Boolean(scope.teamId && scope.eventId && scope.can("conferences.view") && scope.can("attendance.scan"));

  useEffect(() => {
    if (!canScan) return;
    let active = true;
    api.get(`${eventPath(scope.teamId, scope.eventId)}/gates`).then(({ data }) => {
      if (!active) return;
      const requestedGate = scope.requestedScope?.teamId === scope.teamId && scope.requestedScope?.eventId === scope.eventId
        ? scope.requestedScope.gate : null;
      const selection = selectRequestedGate(data.data, data.configured, requestedGate);
      setGateData(data);
      setGate(selection.gate);
      setGateError(selection.error);
      setLoadError("");
    }).catch((failure) => {
      if (active) setLoadError(getApiError(failure));
    });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, scope.requestedScope, canScan, attempt]);

  async function handleCheckIn(event) {
    event.preventDefault();
    if (!canScan || !gateData || submitting || (gateData.configured && !gateData.data.some((item) => item.name === gate && item.is_active))) return;
    setError("");
    setLastCheckIn(null);
    setSubmitting(true);
    try {
      const result = await checkInConferencePass(scope.teamId, scope.eventId, { token: token.trim(), gate: gate.trim() || null });
      setLastCheckIn(result);
      setToken("");
    } catch (failure) {
      if (failure.response?.status === 401) {
        router.replace(`/login?redirect=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
      } else {
        setError(failure.response ? getApiError(failure) : "Entry could not be confirmed. If the connection failed after submission, ask the organizing team to check before trying again.");
      }
    } finally {
      setSubmitting(false);
      tokenInput.current?.focus();
    }
  }

  return <section>
    <div className="super-admin-page-heading flex-wrap"><div>
      <p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Event entry</p>
      <h1>Scan entry pass</h1>
      <p>Choose the event and open gate. Scan the QR using a keyboard-style scanner, or enter its 64-character pass code.</p>
    </div>
      {hasStaffDuties(scope.user) && <Link className="btn btn-outline-secondary" aria-disabled={submitting} onClick={(event) => { if (submitting) event.preventDefault(); }} href="/my-staff-assignments">My event duties</Link>}
      {scope.teamId && scope.eventId && scope.can("staff.manage") && scope.can("conferences.view") && <Link className="btn btn-outline-secondary" aria-disabled={submitting} onClick={(event) => { if (submitting) event.preventDefault(); }} href={`/admin/gates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Manage entry gates</Link>}
    </div>
    <AdminEventScope scope={scope} disabled={submitting} />
    {scope.teamId && !scope.loading && !scope.can("attendance.scan") && <div className="alert alert-warning" role="alert">You need Scan attendance permission for this team.</div>}
    {scope.teamId && !scope.loading && !scope.can("conferences.view") && <div className="alert alert-warning" role="alert">You need View events permission for this team.</div>}
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {canScan && <div className="row g-4 align-items-start">
      <div className="col-lg-7">
        <form className="account-panel d-block" onSubmit={handleCheckIn}>
          <h2>Record attendee entry</h2>
          {loadError ? <div className="alert alert-danger" role="alert">{loadError}<button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setLoadError(""); setGateData(null); setAttempt((value) => value + 1); }}>Retry gates</button></div>
            : !gateData ? <p role="status">Loading gates...</p> : <>
              {gateError && <p className="alert alert-warning" role="alert">{gateError}</p>}
              <label className="d-block mb-3">Entry gate{!gateData.configured && " (optional)"}
                {gateData.configured ? <select className="form-select mt-1" required value={gate} disabled={submitting} onChange={(event) => { setGate(event.target.value); setGateError(""); setLastCheckIn(null); setError(""); setToken(""); }}>
                  <option value="">Choose an open gate</option>
                  {gateData.data.map((item) => <option key={item.id} value={item.name} disabled={!item.is_active}>{item.name}{!item.is_active ? " (Closed)" : ""}</option>)}
                </select> : <input className="form-control mt-1" maxLength={120} value={gate} disabled={submitting} onChange={(event) => { setGate(event.target.value); setLastCheckIn(null); setError(""); setToken(""); }} placeholder="e.g. Main entrance" />}
              </label>
              <label className="d-block mb-3">Pass QR code / pass code
                <input ref={tokenInput} className="form-control form-control-lg font-monospace mt-1" required minLength={64} maxLength={64} pattern="[A-Za-z0-9]{64}" autoComplete="off" disabled={submitting} value={token} onChange={(event) => { setToken(event.target.value); setLastCheckIn(null); setError(""); }} placeholder="Scan QR or enter 64-character code" />
              </label>
              <button className="btn btn-primary" type="submit" disabled={submitting || (gateData.configured && !gateData.data.some((item) => item.name === gate && item.is_active))}>{submitting ? "Checking pass..." : "Confirm entry"}</button>
            </>}
        </form>
      </div>
      <div className="col-lg-5">
        {lastCheckIn ? <div className="account-panel d-block border-success" role="status">
          <span className="role-tag status-published">Entry confirmed</span>
          <h2 className="mt-3">{lastCheckIn.delegate_name}</h2>
          <p className="text-secondary">{lastCheckIn.registration_number} &middot; {lastCheckIn.category}</p>
          <p className="mb-0"><strong>Checked in:</strong> {new Date(lastCheckIn.checked_in_at).toLocaleString()}</p>
          {lastCheckIn.gate && <p className="mb-0"><strong>Gate:</strong> {lastCheckIn.gate}</p>}
        </div> : <div className="account-panel d-block"><h2>Before scanning</h2><p className="mb-0">Entry is accepted only during the published event for an active pass with approval and payment clearance. Each pass can enter once.</p></div>}
      </div>
    </div>}
  </section>;
}
