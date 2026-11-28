"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getApiError } from "@/services/auth";
import { getOrganizations } from "@/services/conferences";
import { canAccessEventTeam } from "@/services/permissions";
import useEventSession from "@/services/use-event-session";

export default function RequestEventSetup({ request, saving, onAction }) {
  const { user } = useEventSession();
  const [teams, setTeams] = useState([]);
  const [teamId, setTeamId] = useState("");
  const [paymentPolicy, setPaymentPolicy] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getOrganizations().then((result) => {
      if (active) { setTeams(result); setError(""); setLoading(false); }
    }).catch((failure) => {
      if (active) { setError(getApiError(failure)); setLoading(false); }
    });
    return () => { active = false; };
  }, [attempt]);

  const eligible = teams.filter((team) => team.status === "active" && canAccessEventTeam(user, team, "conferences.manage"));
  const eventTeam = teams.find((team) => team.id === request.conference?.organization_id);
  const canOpenEvent = canAccessEventTeam(user, eventTeam, "conferences.view");

  if (loading) return <p role="status" className="mt-3">Loading event teams...</p>;
  if (error) return <div className="alert alert-danger mt-3" role="alert">{error} <button type="button" className="btn btn-outline-secondary" disabled={saving} onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Try again</button></div>;
  if (request.status === "planned" && request.conference) {
    return canOpenEvent
      ? <Link className={`btn btn-primary mt-3${saving ? " disabled" : ""}`} aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }} href={`/admin/conferences?organizationId=${encodeURIComponent(request.conference.organization_id)}&conferenceId=${encodeURIComponent(request.conference.id)}`}>Continue event setup</Link>
      : <p className="alert alert-info mt-3">The private event draft has been created. An event team member with event viewing access can continue setup.</p>;
  }
  if (request.status !== "accepted") return null;
  if (!eligible.length) return <p className="alert alert-info mt-3">The quotation is accepted. An event manager with access to an active organizing team must create the private draft.</p>;
  return <form className="planning-quote-editor" onSubmit={(event) => {
    event.preventDefault();
    onAction("convert", { organization_id: teamId, requires_payment: paymentPolicy === "required", confirmed: true });
  }}>
    <h3>Next: create a private event draft</h3>
    <p>The accepted dates, currency and attendee estimate will be copied. This does not publish the event, record client payment or create delegate fees.</p>
    <label className="d-block mb-3">Organizing event team<select className="form-select mt-2" required disabled={saving} value={teamId} onChange={(event) => setTeamId(event.target.value)}><option value="">Choose a team</option>{eligible.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
    <label className="d-block mb-3">Delegate payment policy<select className="form-select mt-2" required disabled={saving} value={paymentPolicy} onChange={(event) => setPaymentPolicy(event.target.value)}><option value="">Choose a policy</option><option value="required">Require verified payment before a paid delegate receives a pass</option><option value="optional">Payment optional for delegate passes</option></select></label>
    <p className="small text-secondary">Delegate payment is separate from the client quotation. Online payments are not connected.</p>
    <button className="btn btn-primary" disabled={saving || !teamId || !paymentPolicy}>Create private draft</button>
  </form>;
}
