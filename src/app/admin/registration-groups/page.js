"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { getAllRecords, eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import AppIcon from "@/components/AppIcon";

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
  const acceptedCount = groups.reduce((total, group) => total + group.invitations.filter((item) => item.status === "accepted").length, 0);
  const pendingCount = groups.reduce((total, group) => total + group.invitations.filter((item) => item.status === "pending").length, 0);
  let groupContent = null;
  if (!scope.eventId) {
    groupContent = null;
  } else if (!canView) {
    groupContent = <p role="alert">You need View registrations permission for this event team.</p>;
  } else if (!loaded) {
    groupContent = <p role="status">Loading groups...</p>;
  } else if (!groups.length) {
    groupContent = <div className="account-panel d-block registration-groups-empty"><div className="setup-resource-icon"><AppIcon name="building" /></div><h2>No group registrations yet</h2><p>Coordinators can create hospital/institution groups or import a corporate Excel list from My group registrations.</p><Link className="btn btn-primary" href="/my-registration-groups">Create or import a group</Link></div>;
  } else {
    groupContent = <div className="registration-groups-list">{groups.map((group) => {
      const accepted = group.invitations.filter((item) => item.status === "accepted").length;
      const pending = group.invitations.filter((item) => item.status === "pending").length;
      return (
        <section className="account-panel d-block registration-group-card" key={group.id}>
          <div className="registration-group-card-heading">
            <div>
              <span className={group.is_corporate ? "role-tag status-published" : "role-tag"}>{group.is_corporate ? "Corporate" : "Institution"} group</span>
              <h2>{group.name}</h2>
              <p>{group.reference} · {group.invitations.length} invited · {pending} waiting · {accepted} accepted</p>
            </div>
            <Link className="btn btn-primary" href={`/admin/registrations?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}&groupId=${encodeURIComponent(group.id)}`}>Review applications</Link>
          </div>
          <div className="table-responsive">
            <table className="table mb-0">
              <thead><tr><th>Attendee email</th><th>Invitation</th><th>Application status</th></tr></thead>
              <tbody>{group.invitations.map((item) => <tr key={item.id}>
                <td>{item.email}</td>
                <td><span className={`status-dot status-${item.status}`}>{item.status}</span></td>
                <td>{item.registration_number ? `${item.registration_number} · ${item.registration_status || "submitted"}` : "Not submitted"}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </section>
      );
    })}</div>;
  }

  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-registration-groups">Create / import groups</Link><Link href="/admin/finance">Company bills & payments</Link></header><section className="workspace-content container">
    <div className="registration-groups-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> CORPORATE ATTENDEES</p><h1>Group registrations</h1><p>Review institution/corporate invitations and each attendee&apos;s own application.</p></div><Link className="btn btn-primary" href="/my-registration-groups">Create or import group</Link></div>
    <div className="registration-groups-summary"><article><span><AppIcon name="building" /></span><div><small>Groups</small><strong>{groups.length}</strong></div></article><article><span><AppIcon name="user-doctor" /></span><div><small>Awaiting response</small><strong>{pendingCount}</strong></div></article><article><span><AppIcon name="shield-halved" /></span><div><small>Accepted invitations</small><strong>{acceptedCount}</strong></div></article></div>
    <AdminEventScope scope={scope} />
    {error && <div role="alert" className="alert alert-danger">{error}</div>}
    {scope.teamId && !scope.loading && !canView && <p role="alert">You need View registrations permission for this event team.</p>}
    {groupContent}
  </section></main>;
}
