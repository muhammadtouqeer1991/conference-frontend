"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ExhibitionFloorMap from "@/components/ExhibitionFloorMap";
import EventSiteHeader from "@/components/EventSiteHeader";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { allocationTiers } from "@/services/exhibition-input";
import "@/app/home.css";
import "../../public-events.css";

function PublicFloorPlan() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    let active = true;
    api.get(`/conferences/${encodeURIComponent(slug)}/floor-plans`).then((response) => { if (active) setData(response.data.data); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [slug]);
  return <main id="public-events-content" className="workspace-content public-events-content container">
    <nav className="d-flex flex-wrap gap-3 mb-4" aria-label="Exhibition navigation"><Link href={`/conferences/${encodeURIComponent(slug)}`}>Back to conference</Link><Link href="/my-exhibition">My exhibition allocation</Link></nav>
    <h1>{data?.conference_name || "Exhibition"} floor maps</h1><p className="text-secondary">Published booth layout and current availability. Pending requests do not hold space. Company/contact details and the private allocation queue are not public.</p>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading floor maps...</p> : !data.plans.length ? <p>No published floor maps yet.</p> : data.plans.map((plan) => <article className="account-panel d-block mb-4" key={plan.id}>
      <ExhibitionFloorMap plan={plan} selected={selected?.planId === plan.id ? selected.booth.id : ""} onSelect={(booth) => setSelected({ planId: plan.id, booth })} />
      {selected?.planId === plan.id && <p className="mt-3">Booth {selected.booth.number}: {selected.booth.availability} · {selected.booth.width_cm / 100} × {selected.booth.height_cm / 100} m · Minimum {allocationTiers[selected.booth.minimum_tier]} or higher · Location priority {selected.booth.location_priority}. Requesting requires your own approved matching stall booking.</p>}
    </article>)}
  </main>;
}

export default function PublicFloorPlanPage() {
  return <div className="organization-home public-events"><a className="home-skip-link" href="#public-events-content">Skip to floor maps</a><EventSiteHeader /><Suspense fallback={<main id="public-events-content" className="container public-events-content"><p role="status">Loading floor map...</p></main>}><PublicFloorPlan /></Suspense></div>;
}
