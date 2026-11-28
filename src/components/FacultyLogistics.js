"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { formatMinorMoney } from "@/services/money";
import { facultyLogisticsPayload, validateFacultyLogistics } from "@/services/faculty-logistics-input";

const emptyForm = { event_id: "", travel_required: true, transport: "air", arrival_at: "", departure_at: "", origin: "",
  destination: "", travel_details: "", pickup_required: false, drop_required: false, accommodation: "none",
  hotel_reservation_id: "", request_notes: "", confirmed: false };

export default function FacultyLogistics({ base = "", actorId = "" }) {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [reviews, setReviews] = useState({});
  const [coordination, setCoordination] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get(`${base ? `${base}/faculty-logistics` : "/faculty-logistics/mine"}?page=${page}`)
      .then((response) => { if (active) { setData(response.data.data); setError(""); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, page, revision]);
  async function act(path, payload, message, submitted = false) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api.post(path, payload);
      setRevision((value) => value + 1); setNotice(message);
      setReviews({}); setCoordination({});
      if (submitted) { setPage(1); setForm({ ...emptyForm, event_id: form.event_id }); }
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  const event = data?.events?.find((item) => item.id === form.event_id);
  function update(name, value) { setForm((current) => ({ ...current, [name]: value })); }
  return <section className="account-panel d-block my-4 text-break">
    <h2 className="h4">Faculty travel & accommodation</h2>
    <p>Private coordination for approved speakers and accepted chairs/moderators. Submit your own request before event start. New versions replace the active plan without erasing history; another organizer must review them. Coordination updates close at event end.</p>
    <p>Tracking does not buy tickets, reserve rooms, approve hotel requests, waive fees, reimburse costs or grant attendee access. A linked hotel reservation keeps its normal inventory, approval and saved-price rules. External arrangements are notes only, not internal hotel allocations.</p>
    {error && <p className="alert alert-danger" role="alert">{error}</p>}
    {notice && <p className="alert alert-success" role="status">{notice}</p>}
    {!data ? !error && <p role="status">Loading faculty logistics...</p> : <>
      {!base && <form onSubmit={(e) => {
        e.preventDefault();
        const failure = validateFacultyLogistics(form, event);
        if (failure) { setError(failure); return; }
        act(`/conferences/${encodeURIComponent(event.slug)}/faculty-logistics`, facultyLogisticsPayload(form),
          "Private logistics version submitted. Independent review is required; no tickets or rooms were booked.", true);
      }}><fieldset disabled={busy}><legend className="h5">Submit my travel/accommodation plan</legend>
        <label className="d-block mb-2">Logistics event<select className="form-select" required value={form.event_id} onChange={(e) => setForm({ ...emptyForm, event_id: e.target.value })}>
          <option value="">Choose an eligible faculty event</option>{data.events.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {!data.events.length && <p>No eligible upcoming events. Approval as a speaker or an accepted active faculty duty is required.</p>}
        {event && <p className="small">Event: {new Date(event.starts_at).toLocaleString()} to {new Date(event.ends_at).toLocaleString()} / event timezone {event.timezone}. Enter arrival/departure in your browser&apos;s local timezone; they are saved in UTC.</p>}
        <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={form.travel_required} onChange={(e) => update("travel_required", e.target.checked)} />I need travel coordination</label>
        {form.travel_required && <>
          <label className="d-block mb-2">Travel mode<select className="form-select" value={form.transport} onChange={(e) => update("transport", e.target.value)}><option value="air">Air</option><option value="train">Train</option><option value="road">Road</option></select></label>
          <label className="d-block mb-2">Arrival date and time<input type="datetime-local" className="form-control" required value={form.arrival_at} onChange={(e) => update("arrival_at", e.target.value)} /></label>
          <label className="d-block mb-2">Departure date and time<input type="datetime-local" className="form-control" required value={form.departure_at} onChange={(e) => update("departure_at", e.target.value)} /></label>
          <label className="d-block mb-2">Travel origin<input className="form-control" required maxLength={200} value={form.origin} onChange={(e) => update("origin", e.target.value)} /></label>
          <label className="d-block mb-2">Arrival destination<input className="form-control" required maxLength={200} value={form.destination} onChange={(e) => update("destination", e.target.value)} /></label>
          <label className="d-block mb-2">Route or travel details (optional)<textarea className="form-control" maxLength={2000} value={form.travel_details} onChange={(e) => update("travel_details", e.target.value)} /></label>
          <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={form.pickup_required} onChange={(e) => update("pickup_required", e.target.checked)} />Request arrival pickup</label>
          <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={form.drop_required} onChange={(e) => update("drop_required", e.target.checked)} />Request departure drop</label>
        </>}
        <label className="d-block mb-2">Accommodation coordination<select className="form-select" value={form.accommodation} onChange={(e) => setForm({ ...form, accommodation: e.target.value, hotel_reservation_id: "", confirmed: false })}>
          <option value="none">Not requested</option><option value="linked_reservation">Link my existing event hotel reservation</option><option value="external">Request external accommodation coordination</option>
        </select></label>
        {form.accommodation === "linked_reservation" && <>
          <label className="d-block mb-2">My event hotel reservation<select className="form-select" required value={form.hotel_reservation_id} onChange={(e) => update("hotel_reservation_id", e.target.value)}>
            <option value="">Choose your own submitted/approved reservation</option>{data.reservations.filter((reservation) => reservation.conference_id === form.event_id).map((reservation) => <option key={reservation.id} value={reservation.id}>{reservation.hotel} / {reservation.room} / {reservation.check_in} to {reservation.check_out} / {reservation.status}</option>)}
          </select></label>
          <p><Link href="/my-hotel-reservations">My hotel requests</Link>. Submit a normal hotel reservation from the event page first; linking creates no new room allocation.</p>
        </>}
        <label className="d-block mb-2">Private logistics request notes<textarea className="form-control" required={form.accommodation === "external"} minLength={10} maxLength={2000} value={form.request_notes} onChange={(e) => update("request_notes", e.target.value)} /></label>
        <p className="small">Do not include passport/identity numbers, card details, patient data or ticket files. These private notes are for coordination only.</p>
        <label className="d-flex gap-2 mb-2"><input type="checkbox" required checked={form.confirmed} onChange={(e) => update("confirmed", e.target.checked)} />I personally confirm this request and private organizer coordination, without ticket purchase, hotel approval or payment waiver.</label>
        <button className="btn btn-primary" disabled={!form.event_id}>Submit faculty logistics version</button>
      </fieldset></form>}
      <h3 className="h5 mt-4">Private travel/accommodation history</h3>
      {!data.records.length ? <p>No faculty logistics requests yet.</p> : data.records.map((record) => <article className="border-bottom py-3" key={record.id}>
        <h4 className="h6">{record.name} / logistics version {record.version} / {record.status}{record.withdrawn_at && " / withdrawn"}{!record.is_latest && " / superseded"}</h4>
        <p>{record.event_name} / submitted {new Date(record.created_at).toLocaleString()}</p>
        {record.travel_required ? <><p>{record.transport} / {record.origin} to {record.destination}</p><p>Arrival {new Date(record.arrival_at).toLocaleString()} / departure {new Date(record.departure_at).toLocaleString()}</p>
          <p>Pickup {record.pickup_required ? "requested" : "not requested"} / drop {record.drop_required ? "requested" : "not requested"}</p>
          {record.travel_details && <p>{record.travel_details}</p>}</> : <p>No travel coordination requested.</p>}
        <p>Accommodation: {record.accommodation}</p>
        {record.reservation && <p>Linked hotel: {record.reservation.hotel} / {record.reservation.room} / {record.reservation.check_in} to {record.reservation.check_out} / current reservation status {record.reservation.status} / saved quote {formatMinorMoney(record.reservation.fee_minor, record.reservation.currency)}. This is not a payment record or logistics approval.</p>}
        {record.request_notes && <p>Request notes: {record.request_notes}</p>}
        {record.review_notes && <p>Organizer review: {record.review_notes}</p>}
        {record.updates.length > 0 && <section><h5 className="h6">Coordination history (latest first)</h5>{record.updates.map((item) => <p key={item.id}>#{item.sequence} / {item.coordination_status} / {new Date(item.created_at).toLocaleString()} / {item.notes}</p>)}</section>}
        {base && record.user_id === actorId && <p>Another authorized organizer must review and coordinate your own request.</p>}
        {base && record.user_id !== actorId && record.review_open && <fieldset disabled={busy}>
          <label className="d-block mb-2">Logistics review notes for {record.name} version {record.version}<textarea className="form-control" maxLength={2000} value={reviews[record.id]?.notes || ""} onChange={(e) => setReviews({ ...reviews, [record.id]: { ...reviews[record.id], notes: e.target.value } })} /></label>
          <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={reviews[record.id]?.confirmed || false} onChange={(e) => setReviews({ ...reviews, [record.id]: { ...reviews[record.id], confirmed: e.target.checked } })} />I independently reviewed this logistics plan; this does not book travel or approve hotel inventory.</label>
          {["reviewed", "needs_changes"].map((status) => <button key={status} className="btn btn-outline-primary me-2" disabled={!reviews[record.id]?.confirmed || (reviews[record.id]?.notes?.trim().length || 0) < 10} onClick={() => act(`${base}/faculty-logistics/${record.id}/review`, { status, review_notes: reviews[record.id].notes, confirmed: true }, "Immutable logistics review recorded.")}>{status === "reviewed" ? "Review logistics plan" : "Request logistics changes"}</button>)}
        </fieldset>}
        {base && record.user_id !== actorId && record.coordination_open && <fieldset disabled={busy}>
          <label className="d-block mb-2">Coordination status for {record.name} version {record.version}<select className="form-select" value={coordination[record.id]?.status || "in_progress"} onChange={(e) => setCoordination({ ...coordination, [record.id]: { ...coordination[record.id], status: e.target.value } })}><option value="in_progress">In progress</option><option value="arranged">Arrangements recorded</option><option value="completed">Coordination completed</option></select></label>
          <label className="d-block mb-2">Coordination notes for {record.name} version {record.version}<textarea className="form-control" maxLength={2000} value={coordination[record.id]?.notes || ""} onChange={(e) => setCoordination({ ...coordination, [record.id]: { ...coordination[record.id], notes: e.target.value } })} /></label>
          <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={coordination[record.id]?.confirmed || false} onChange={(e) => setCoordination({ ...coordination, [record.id]: { ...coordination[record.id], confirmed: e.target.checked } })} />I verified these coordination notes outside this system; hotel/payment records remain separate.</label>
          <button className="btn btn-outline-primary" disabled={!coordination[record.id]?.confirmed || (coordination[record.id]?.notes?.trim().length || 0) < 10} onClick={() => act(`${base}/faculty-logistics/${record.id}/coordinate`, { coordination_status: coordination[record.id].status || "in_progress", notes: coordination[record.id].notes, confirmed: true }, "New private coordination history entry saved.")}>Save faculty coordination</button>
        </fieldset>}
        {!base && !record.withdrawn_at && <button className="btn btn-outline-danger" disabled={busy} onClick={() => {
          if (window.confirm(`Withdraw logistics version ${record.version} for ${record.event_name}? Future coordination stops. Existing tickets/hotel reservations are not cancelled; contact your organizer separately.`)) act(`/faculty-logistics/${record.id}/withdraw`, { confirmed: true }, "Request withdrawn. History remains; no external ticket or hotel was cancelled.");
        }}>Withdraw logistics request</button>}
      </article>)}
      {data.last_page > 1 && <nav aria-label="Faculty logistics history pages" className="d-flex gap-2 mt-3"><button className="btn btn-outline-secondary" disabled={busy || page <= 1} onClick={() => setPage(page - 1)}>Previous logistics page</button><span>Page {data.current_page} / {data.last_page}</span><button className="btn btn-outline-secondary" disabled={busy || page >= data.last_page} onClick={() => setPage(page + 1)}>Next logistics page</button></nav>}
    </>}
  </section>;
}
