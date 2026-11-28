"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, getApiError } from "@/services/auth";
import { getOrganizations } from "@/services/conferences";
import { getAllRecords, teamPath } from "@/services/admin-events";
import { hasTeamPermission } from "@/services/permissions";
import { selectAdminScope } from "@/services/admin-scope-selection";

export function useAdminEventScope(strictRequestedScope = false) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [teams, setTeams] = useState([]);
  const [teamId, setTeamId] = useState("");
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [requestedScope, setRequestedScope] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getOrganizations()]).then(([currentUser, organizations]) => {
      if (!active) return;
      setUser(currentUser);
      setTeams(organizations);
      const query = new URLSearchParams(window.location.search);
      const requestedTeam = query.get("organizationId");
      const requestedEvent = query.get("conferenceId");
      const requestedInvoice = query.get("invoiceId");
      const requestedGate = query.get("gate");
      const requestedSession = query.get("sessionId");
      const incomplete = strictRequestedScope && ((requestedEvent && !requestedTeam) || ((requestedInvoice || requestedGate || requestedSession) && (!requestedTeam || !requestedEvent)));
      const selectedTeam = incomplete ? "" : selectAdminScope(organizations, requestedTeam, strictRequestedScope);
      setRequestedScope({ teamId: requestedTeam, eventId: requestedEvent, invoiceId: requestedInvoice, gate: requestedGate, sessionId: requestedSession });
      setTeamId(selectedTeam);
      if (incomplete) setError("This link does not identify the event team and event. Select them to continue.");
      else if (strictRequestedScope && requestedTeam && !selectedTeam) setError("The requested event team is unavailable. Select an accessible team to continue.");
      if (!selectedTeam) setLoading(false);
    }).catch((failure) => {
      if (!active) return;
      if (failure.response?.status === 401) {
        const destination = `${window.location.pathname}${window.location.search}`;
        router.replace(strictRequestedScope ? `/login?redirect=${encodeURIComponent(destination)}` : "/login");
      }
      else setError(getApiError(failure));
      setLoading(false);
    });
    return () => { active = false; };
  }, [router, strictRequestedScope]);
  useEffect(() => {
    if (!teamId) return;
    let active = true;
    getAllRecords(`${teamPath(teamId)}/conferences`).then((records) => {
      if (!active) return;
      setEvents(records);
      const requestedEvent = requestedScope?.teamId === teamId ? requestedScope.eventId : null;
      const selectedEvent = selectAdminScope(records, requestedEvent, strictRequestedScope);
      if (strictRequestedScope && requestedEvent && !selectedEvent) setError("The requested event is unavailable in this team. Select an event to continue.");
      setEventId(selectedEvent);
    }).catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [teamId, requestedScope, strictRequestedScope]);
  function changeTeam(id) {
    setEvents([]);
    setEventId("");
    setError("");
    setLoading(true);
    setTeamId(id);
  }
  function changeEvent(id) {
    setError("");
    setEventId(id);
  }
  return { user, teams, teamId, events, eventId, error, loading, requestedScope, changeTeam, changeEvent,
    can: (permission) => hasTeamPermission(user, teamId, permission) };
}

export default function AdminEventScope({ scope, disabled = false }) {
  return <>
    <div className="d-flex flex-wrap gap-3 mb-4">
      <label>Event team<select className="form-select mt-2" value={scope.teamId} disabled={disabled || !scope.teams.length} onChange={(event) => scope.changeTeam(event.target.value)}>
        {!scope.teamId && <option value="">{scope.teams.length ? "Select an event team" : "No accessible event teams"}</option>}
        {scope.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
      </select></label>
      <label>Event<select className="form-select mt-2" value={scope.eventId} disabled={disabled || !scope.events.length} onChange={(event) => scope.changeEvent(event.target.value)}>
        {!scope.eventId && <option value="">{scope.loading ? "Loading events..." : scope.events.length ? "Select an event" : "No events in this team"}</option>}
        {scope.events.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
    </div>
    {scope.error && <div className="alert alert-danger" role="alert">{scope.error}</div>}
    {!scope.loading && !scope.error && !scope.teams.length && <p>Create an event team or ask your Super Admin for team access first.</p>}
  </>;
}
