"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getAllRecords } from "@/services/admin-events";
import { areaTypes } from "@/services/area-access-input";
import { mealTime } from "@/services/catering-input";

export default function MyAccessAreasPage() {
  const router = useRouter();
  const [areas, setAreas] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => getAllRecords("/access-areas/mine")).then((rows) => { if (active) { setAreas(rows); setLoaded(true); } })
      .catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 401) router.replace("/login");
        else setError(getApiError(failure));
      });
    return () => { active = false; };
  }, [router]);
  return <EventDashboardShell personal><section className="workspace-content personal-tool-content">
    <h1>My area access & visits</h1><p className="text-secondary">Show your existing QR to the assigned area operator. Main gate entry comes first. Area/category/pass-type rules and attendee overrides determine eligibility; live windows and available capacity apply. Scan exit when leaving, then re-entry is allowed. Area visits do not award session CME or certificates.</p>
    {error ? <p role="alert" className="alert alert-danger">{error}</p> : !loaded ? <p role="status">Loading your area entitlements...</p> : !areas.length ? <p>No area entitlements or visits yet. Ask your event team about your registration category or badge type.</p> : <div className="d-grid gap-3">{areas.map((area) => <article className="account-panel d-block" key={area.id}>
      <h2 className="h4">{area.name}</h2><p>{area.conference_name} / {areaTypes[area.area_type]} / {area.location}</p>
      <p>{mealTime(area.starts_at, area.timezone)} to {mealTime(area.ends_at, area.timezone)} ({area.timezone})</p>
      <p><strong>{area.inside ? "Recorded as inside — scan exit when leaving" : "Not currently inside"}</strong></p>
      {area.eligible ? <><p>Entitled under current rules — entry window and capacity still apply. {area.gate_entered ? "Main gate entry recorded." : "Main gate check-in required first."}</p><Link className="btn btn-outline-primary" href={`/passes/${encodeURIComponent(area.pass_id)}`}>Show existing QR pass</Link></> : <p>Not currently entitled to new entry. Saved visits remain below; an authorized operator can record your exit.</p>}
      {!!area.visits.length && <details className="mt-3"><summary>My recorded visits ({area.visits.length})</summary><ul>{area.visits.map((visit) => <li key={visit.id}>Entry: {mealTime(visit.entered_at, area.timezone)} / Exit: {visit.exited_at ? mealTime(visit.exited_at, area.timezone) : "Not yet recorded"}</li>)}</ul></details>}
    </article>)}</div>}
  </section></EventDashboardShell>;
}
