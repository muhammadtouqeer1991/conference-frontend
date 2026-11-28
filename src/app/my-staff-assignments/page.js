"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import useEventSession from "@/services/use-event-session";
import { getApiError } from "@/services/auth";
import { getMyStaffAssignments } from "@/services/staff";

const dutyLabels = {
  check_in: "Gate check-in",
  session_support: "Session support",
  general: "General event support",
};

export default function MyStaffAssignmentsPage() {
  const { user } = useEventSession();
  return <EventDashboardShell personal footerText="Only authorized event staff may record entry.">{user && <StaffAssignments key={user.id} />}</EventDashboardShell>;
}

function StaffAssignments() {
  const router = useRouter();
  const [assignments, setAssignments] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getMyStaffAssignments()
      .then((result) => {
        if (active) setAssignments(result);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login?redirect=%2Fmy-staff-assignments");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, attempt]);

  return (
    <section>
        <span className="eyebrow">MY EVENT DUTIES</span>
        <h1>My event duties</h1>
        <p className="text-secondary">View your active event duties and assigned locations.</p>
        {error && <div className="alert alert-danger" role="alert">{error} <button className="btn btn-outline-secondary ms-2" onClick={() => { setError(""); setIsLoading(true); setAttempt((value) => value + 1); }}>Try again</button></div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading your assignments...</p></div>
        ) : error ? null : assignments.length === 0 ? (
          <div className="account-panel"><div><h2>No active assignments</h2><p>Your conference organizer has not assigned an event duty to your account.</p></div></div>
        ) : (
          <div className="d-grid gap-3">
            {assignments.map((assignment) => (
              <article className="account-panel" key={assignment.id}>
                <div>
                  <span className="role-tag">{dutyLabels[assignment.duty]}</span>
                  <h2 className="h5 mt-2 mb-1">{assignment.conference.name}</h2>
                  {assignment.gate && <p className="mb-1"><strong>Assigned gate:</strong> {assignment.gate}</p>}
                  {assignment.session && <p className="mb-1"><strong>Session:</strong> {assignment.session.title} · {new Date(assignment.session.starts_at).toLocaleString()}</p>}
                  {assignment.area && <p className="mb-1"><strong>Area/task:</strong> {assignment.area}</p>}
                  {assignment.duty === "check_in" && (
                    <Link
                      className="btn btn-primary btn-sm mt-2"
                      href={`/admin/attendance?organizationId=${encodeURIComponent(assignment.conference.organization_id)}&conferenceId=${encodeURIComponent(assignment.conference.id)}&gate=${encodeURIComponent(assignment.gate)}`}
                    >
                      Open assigned gate check-in
                    </Link>
                  )}
                  {assignment.duty === "session_support" && assignment.session && <Link className="btn btn-primary btn-sm mt-2" href={`/admin/session-attendance?organizationId=${encodeURIComponent(assignment.conference.organization_id)}&conferenceId=${encodeURIComponent(assignment.conference.id)}&sessionId=${encodeURIComponent(assignment.session.id)}`}>Open assigned session check-in</Link>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
  );
}
