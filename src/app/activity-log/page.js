"use client";

import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import useEventSession from "@/services/use-event-session";
import { getActivityLogs } from "@/services/activity-logs";
import { getApiError } from "@/services/auth";

export default function ActivityLogPage() {
  const { user } = useEventSession();
  return <ActivityLog key={user?.id || "loading"} user={user} />;
}

function ActivityLog({ user }) {
  const [records, setRecords] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const superAdmin = user?.roles?.includes("super-admin");
  const company = user?.organizations?.find((organization) => organization.permissions?.includes("reports.view"));
  const scope = superAdmin ? "platform" : company ? "company" : "personal";
  const organizationId = company?.id;

  useEffect(() => {
    if (!user) return;
    let active = true;
    getActivityLogs({ scope, organization_id: scope === "company" ? organizationId : undefined, page, per_page: 25 })
      .then((result) => {
        if (!active) return;
        setRecords(result.data);
        setMeta({ current_page: result.meta.current_page, last_page: result.meta.last_page });
        setError("");
      })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, scope, organizationId, page, attempt]);

  const content = <section className="workspace-content personal-tool-content activity-log-workspace">
    <div className="super-admin-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Activity log</p><h1>{scope === "platform" ? "Platform activity log" : scope === "company" ? `${company?.name} activity log` : "My activity log"}</h1><p>{scope === "platform" ? "View system-wide actions across companies." : scope === "company" ? "View actions recorded in your assigned company only." : "View actions performed by your own account."}</p></div></div>
    {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-outline-secondary ms-2" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Retry</button></div>}
    {loading ? <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading activity...</p></div> : records.length === 0 ? <div className="account-panel"><div><h2>No activity recorded yet</h2><p>Completed workflow actions will appear here with actor and time.</p></div></div> : <>
      <div className="table-responsive account-panel d-block"><table className="table align-middle mb-0"><thead><tr><th>Action</th><th>Actor</th><th>Record</th><th>Time</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}><td><strong className="text-capitalize">{record.event.replaceAll("_", " ").replaceAll(".", " · ")}</strong></td><td>{record.actor?.name || "System"}</td><td>{record.subject_type?.replaceAll("_", " ")}<br /><span className="small text-secondary">{record.subject_id}</span></td><td>{new Date(record.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>
      {meta.last_page > 1 && <nav className="d-flex justify-content-between align-items-center gap-2 mt-3" aria-label="Activity log pages"><button className="btn btn-outline-secondary" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => value - 1); }}>Previous</button><span>Page {meta.current_page} of {meta.last_page}</span><button className="btn btn-outline-secondary" disabled={page >= meta.last_page || loading} onClick={() => { setLoading(true); setPage((value) => value + 1); }}>Next</button></nav>}
    </>}
  </section>;

  if (superAdmin || company) return <EventDashboardShell superAdmin contentAsDiv><div className="super-admin-layout"><AdminWorkspaceSidebar section="activity-log" /><div className="super-admin-main">{content}</div></div></EventDashboardShell>;
  return <EventDashboardShell personal>{content}</EventDashboardShell>;
}
