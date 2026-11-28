"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { getAllRecords, eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";

export default function RegistrationGroupsPage() {
  const scope = useAdminEventScope();
  return <GroupWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function GroupWorkspace({ scope }) {
  const [groups, setGroups] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const canView = scope.can("registrations.view");
  useEffect(() => {
    if (!scope.eventId || !canView) return;
    let active = true;
    getAllRecords(`${eventPath(scope.teamId, scope.eventId)}/registration-groups`).then((rows) => { if (active) { setGroups(rows); setLoaded(true); } })
      .catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(true); } });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canView]);
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-registration-groups">My group registrations & corporate Excel import</Link><Link href="/admin/finance">Company bills & payments</Link></header><section className="workspace-content container"><h1>Group registrations</h1><p>Review institutional and corporate Excel invitations and accepted applications. Each attendee has their own consent, decision, invoice and pass. Invitations alone do not reserve capacity. Finance can link approved unpaid corporate invoices into company bills without duplicate charges.</p><AdminEventScope scope={scope} />
    {error && <div role="alert" className="alert alert-danger">{error}</div>}
    {scope.teamId && !scope.loading && !canView && <p role="alert">You need View registrations permission for this event team.</p>}
    {scope.eventId && canView && (!loaded ? <p role="status">Loading groups...</p> : !groups.length ? <p>No groups for this event.</p> : groups.map((group) => <section className="account-panel d-block mb-3" key={group.id}><h2>{group.name}</h2><p>{group.reference} / {group.invitations.length} invitations / {group.invitations.filter((item) => item.status === "accepted").length} accepted</p><Link className="btn btn-outline-primary mb-3" href={`/admin/registrations?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}&groupId=${encodeURIComponent(group.id)}`}>Review this group&apos;s applications</Link><div className="table-responsive"><table className="table"><thead><tr><th>Email</th><th>Invitation</th><th>Application</th></tr></thead><tbody>{group.invitations.map((item) => <tr key={item.id}><td>{item.email}</td><td>{item.status}</td><td>{item.registration_number || "-"} / {item.registration_status || "-"}</td></tr>)}</tbody></table></div></section>))}
  </section></main>;
}
