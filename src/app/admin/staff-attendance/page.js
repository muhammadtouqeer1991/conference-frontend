"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { eventPath } from "@/services/admin-events";

export default function StaffAttendancePage() {
  const scope = useAdminEventScope();
  return <StaffAttendanceWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function StaffAttendanceWorkspace({ scope }) {
  const [members, setMembers] = useState([]);
  const [entries, setEntries] = useState([]);
  const [userId, setUserId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [revision, setRevision] = useState(0);
  const canManage = scope.can("staff.manage");
  useEffect(() => {
    if (!scope.eventId || !canManage) return;
    let active = true;
    api.get(`${eventPath(scope.teamId, scope.eventId)}/attendance/staff`).then((response) => {
      if (!active) return;
      setMembers(response.data.data.members); setEntries(response.data.data.attendance);
      setUserId(response.data.data.members[0]?.id || ""); setLoaded(true);
    }).catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(true); } });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canManage, revision]);
  async function record(id, action) {
    setSaving(true); setError(""); setNotice("");
    try {
      await api.post(`${eventPath(scope.teamId, scope.eventId)}/attendance/staff`, { user_id: id, action });
      setNotice(action === "in" ? "Staff arrival recorded." : "Staff departure recorded.");
      setRevision((value) => value + 1);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  const arrivingMembers = members.filter((member) => !entries.some((entry) => entry.user_id === member.id));
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/admin/staff">Assign staff duties</Link></header><section className="workspace-content container">
    <h1>Staff attendance</h1><p className="text-secondary">Record arrival and departure during the live event. Active duty assignment is required for arrival. One attendance record per staff member per event; this is not delegate gate entry.</p>
    <AdminEventScope scope={scope} disabled={saving} />
    {error && <div role="alert" className="alert alert-danger">{error}</div>}{notice && <div role="status" className="alert alert-success">{notice}</div>}
    {scope.teamId && !scope.loading && !canManage && <p role="alert">You need Manage staff permission for this team.</p>}
    {scope.eventId && canManage && (!loaded ? <p role="status">Loading staff attendance...</p> : <>
      <form className="account-panel d-block mb-4" onSubmit={(event) => { event.preventDefault(); record(userId, "in"); }}>
        <label className="d-block">Staff member<select className="form-select mt-2" value={arrivingMembers.some((member) => member.id === userId) ? userId : ""} disabled={saving} onChange={(event) => setUserId(event.target.value)}><option value="">{!members.length ? "Assign staff duties first" : !arrivingMembers.length ? "All assigned staff have arrived" : "Choose staff member"}</option>{arrivingMembers.map((member) => <option key={member.id} value={member.id}>{member.name} ({member.email})</option>)}</select></label><button className="btn btn-primary mt-3" disabled={saving || !arrivingMembers.some((member) => member.id === userId)}>Record staff arrival</button>
      </form>
      <section className="account-panel d-block"><h2>Attendance records</h2>{!entries.length ? <p>No staff attendance recorded yet.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Staff member</th><th>Arrival</th><th>Departure</th><th>Action</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{entry.user.name}</td><td>{new Date(entry.checked_in_at).toLocaleString()}</td><td>{entry.checked_out_at ? new Date(entry.checked_out_at).toLocaleString() : "On duty"}</td><td>{!entry.checked_out_at && <button className="btn btn-sm btn-outline-secondary" disabled={saving} onClick={() => record(entry.user_id, "out")}>Record departure</button>}</td></tr>)}</tbody></table></div>}</section>
    </>)}
  </section></main>;
}
