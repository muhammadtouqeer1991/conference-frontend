"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ExhibitionFloorMap from "@/components/ExhibitionFloorMap";
import ExhibitorOperations from "@/components/ExhibitorOperations";
import EventDashboardShell from "@/components/EventDashboardShell";
import { api } from "@/services/api";
import { getCurrentUser, getApiError } from "@/services/auth";
import { allocationTiers } from "@/services/exhibition-input";

export default function MyExhibitionPage() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [bookingId, setBookingId] = useState("");
  const [selection, setSelection] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => api.get("/exhibition/mine")).then((response) => { if (active) setData(response.data.data); })
      .catch((failure) => { if (!active) return; if (failure.response?.status === 401) router.replace("/login"); else setError(getApiError(failure)); });
    return () => { active = false; };
  }, [router, revision]);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await api.post(`/conferences/${selection.slug}/floor-plans/${selection.planId}/booths/${selection.booth.id}/requests`, { stall_booking_id: bookingId, confirmed });
      setSelection(null); setConfirmed(false); setRevision((current) => current + 1);
      setNotice("Request saved without a space hold or new fee. Organizer approval and priority queue determine allocation.");
    } catch (failure) { setError(getApiError(failure)); } finally { setBusy(false); }
  }
  async function withdraw(id) {
    setBusy(true); setError(""); setNotice("");
    try { await api.post(`/booth-requests/${id}/withdraw`); setRevision((current) => current + 1); setNotice("Pending request withdrawn. No underlying booking or payment changed."); }
    catch (failure) { setError(getApiError(failure)); } finally { setBusy(false); }
  }
  return <EventDashboardShell personal><section className="workspace-content personal-tool-content">
    <h1>My exhibition booth allocation</h1><p><Link href="/my-stall-bookings">My stall bookings</Link> · <Link href="/my-exhibition-leads">My booth scanner, visits & contact consent</Link></p><p className="text-secondary">An approved stall booking is required. Select a physical booth matching its booking option; only one pending/current allocation per booking is allowed. Requests close at event start and do not reserve space. Your verified approved sponsor tier for the same account/company determines priority; no role, charge or attendee pass is created.</p>
    {error && <p className="alert alert-danger" role="alert">{error}</p>}{notice && <p className="alert alert-success" role="status">{notice}</p>}
    {!data ? !error && <p role="status">Loading your exhibition workspace...</p> : <>
      {data.events.map((event) => <section className="account-panel d-block mb-4" key={event.id}><h2 className="h3">{event.name}</h2>
        <label className="d-block mb-3">Approved stall booking for {event.name}<select className="form-select mt-1" disabled={busy} value={event.bookings.some((row) => row.id === bookingId) ? bookingId : ""} onChange={(e) => { setBookingId(e.target.value); setSelection(null); setConfirmed(false); }}><option value="">Choose your approved booking</option>{event.bookings.map((row) => <option key={row.id} value={row.id}>{row.company_name} / {row.stall_name}</option>)}</select></label>
        {event.plans.map((plan) => <div className="mb-4" key={plan.id}><ExhibitionFloorMap plan={plan} selected={selection?.booth.id} onSelect={(booth) => { if (!busy) { setSelection({ eventId: event.id, slug: event.slug, planId: plan.id, booth }); setConfirmed(false); } }} />
          <div className="d-flex flex-wrap gap-2">{plan.booths.map((booth) => <button className="btn btn-outline-secondary btn-sm" key={booth.id} disabled={busy} onClick={() => { setSelection({ eventId: event.id, slug: event.slug, planId: plan.id, booth }); setConfirmed(false); }}>{booth.number}: {booth.availability}</button>)}</div>
        </div>)}
        {selection?.eventId === event.id && <form onSubmit={submit}><fieldset disabled={busy}><legend className="h5">Request booth {selection.booth.number}</legend><p>{selection.booth.availability} / Minimum {allocationTiers[selection.booth.minimum_tier]} or higher / {selection.booth.width_cm / 100} × {selection.booth.height_cm / 100} m</p>
          <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I understand this is a request, not a space hold, payment or entry pass.</label><button className="btn btn-primary" disabled={!bookingId || !event.bookings.some((row) => row.id === bookingId && row.exhibition_stall_id === selection.booth.exhibition_stall_id) || selection.booth.availability !== "available"}>Request selected booth</button>
        </fieldset></form>}
        {!event.plans.length && <p>No published floor map yet. Your approved stall booking remains valid; contact the event team about physical placement.</p>}
      </section>)}
      {!data.events.length && <p>No approved stall bookings at an active published event yet. <Link href="/conferences">Browse conferences</Link>.</p>}
      <h2 className="h4">My allocation history</h2>{!data.requests.length ? <p>No physical booth requests yet.</p> : data.requests.map((row) => <article className="account-panel d-block mb-3" key={row.id}>
        <h3 className="h5">Booth {row.booth.number} / {row.booth.floor_plan.name}</h3><p>{row.company_snapshot} / {row.status} / Saved priority: {allocationTiers[row.tier_snapshot]}</p><p>Setup: {row.setup_status}{row.setup_reference ? ` / ${row.setup_reference}` : ""}</p>
        {row.decision_reason && <p>Decision: {row.decision_reason}</p>}{row.release_reason && <p>Release: {row.release_reason}</p>}
        {row.status === "submitted" && <button className="btn btn-outline-secondary" disabled={busy} onClick={() => withdraw(row.id)}>Withdraw pending request</button>}
        <p className="small">Allocation/setup does not process or verify the underlying stall payment. No attendee gate access is granted.</p>
      </article>)}
      <ExhibitorOperations />
    </>}
  </section></EventDashboardShell>;
}
