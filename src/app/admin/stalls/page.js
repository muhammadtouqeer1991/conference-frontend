"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getConferences, getOrganizations } from "@/services/conferences";
import {
  archiveStall,
  decideStallBooking,
  getStallBookings,
  getStalls,
  saveStall,
} from "@/services/stalls";

const emptyForm = {
  name: "",
  location: "",
  description: "",
  fee: "0",
  capacity: "",
  is_active: true,
  application_closes_at: "",
};

function formatFee(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
  }).format((amount || 0) / 100);
}

function toApiDate(value) {
  return value ? new Date(value).toISOString() : null;
}

export default function StallsAdminPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [stalls, setStalls] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("setup");
  const [stallSearch, setStallSearch] = useState("");
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatus, setBookingStatus] = useState("submitted");
  const [rejectionReasons, setRejectionReasons] = useState({});

  const selectedConference = conferences.find((item) => item.id === conferenceId);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(() => getOrganizations())
      .then((result) => {
        if (!active) return;
        setOrganizations(result);
        setOrganizationId(result[0]?.id || "");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!organizationId) return undefined;
    let active = true;
    getConferences(organizationId, { per_page: 100 })
      .then((response) => {
        if (!active) return;
        setConferences(response.data);
        setConferenceId((current) => response.data.some((item) => item.id === current)
          ? current
          : response.data[0]?.id || "");
        if (response.data.length === 0) setIsLoading(false);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(getApiError(requestError));
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;
    let active = true;
    Promise.all([
      getStalls(organizationId, conferenceId),
      getStallBookings(organizationId, conferenceId),
    ])
      .then(([stallPage, bookingPage]) => {
        if (!active) return;
        setStalls(stallPage.data);
        setBookings(bookingPage.data);
        setError("");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId, conferenceId]);

  async function reload() {
    const [stallPage, bookingPage] = await Promise.all([
      getStalls(organizationId, conferenceId),
      getStallBookings(organizationId, conferenceId),
    ]);
    setStalls(stallPage.data);
    setBookings(bookingPage.data);
  }

  function startEditing(stall) {
    setEditingId(stall.id);
    setForm({
      name: stall.name,
      location: stall.location || "",
      description: stall.description,
      fee: (stall.fee_minor / 100).toFixed(2),
      capacity: stall.capacity ?? "",
      is_active: stall.is_active,
      application_closes_at: stall.application_closes_at
        ? new Date(new Date(stall.application_closes_at).getTime() - new Date(stall.application_closes_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
        : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSave(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      await saveStall(organizationId, conferenceId, {
        name: form.name.trim(),
        location: form.location.trim() || null,
        description: form.description.trim(),
        fee_minor: Math.round(Number(form.fee) * 100),
        capacity: form.capacity === "" ? null : Number(form.capacity),
        is_active: form.is_active,
        application_closes_at: toApiDate(form.application_closes_at),
      }, editingId || null);
      setNotice(editingId ? "Exhibition stall updated." : "Exhibition stall created.");
      setForm(emptyForm);
      setEditingId("");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchive(stall) {
    if (!window.confirm(`Archive ${stall.name}? Existing applications will be retained.`)) return;
    setSavingId(stall.id);
    setError("");
    setNotice("");
    try {
      await archiveStall(organizationId, conferenceId, stall.id);
      setNotice(`${stall.name} archived.`);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  async function handleDecision(booking, decision) {
    const notes = decision === "rejected" ? rejectionReasons[booking.id]?.trim() || "" : null;
    if (decision === "rejected" && notes.length < 10) {
      setError("Enter a rejection reason of at least 10 characters.");
      return;
    }

    setSavingId(booking.id);
    setError("");
    setNotice("");
    try {
      await decideStallBooking(organizationId, conferenceId, booking.id, decision, notes?.trim() || null);
      setNotice(`Application ${decision}.`);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  const activeStalls = stalls.filter((stall) => stall.is_active && !stall.deleted_at).length;
  const waitingBookings = bookings.filter((booking) => booking.status === "submitted").length;
  const approvedBookings = bookings.filter((booking) => booking.status === "approved").length;
  const stallTerm = stallSearch.trim().toLowerCase();
  const visibleStalls = stalls.filter((stall) => !stallTerm || [stall.name, stall.location, stall.description].filter(Boolean).some((value) => String(value).toLowerCase().includes(stallTerm)));
  const bookingTerm = bookingSearch.trim().toLowerCase();
  const visibleBookings = bookings.filter((booking) => {
    const statusMatches = bookingStatus === "all" || booking.status === bookingStatus;
    return statusMatches && (!bookingTerm || [booking.company_name, booking.contact_name, booking.contact_email, booking.stall?.name]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(bookingTerm)));
  });
  const floorHref = `/admin/floor-plans?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`;

  return (
    <main className="workspace-page">
      <header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={floorHref}>Floor maps & physical allocation</Link></header>
      <section className="workspace-content container">
        <header className="stalls-page-heading"><div><span className="eyebrow">Exhibition operations</span><h1>Booths & exhibitors</h1><p>Create booth options, review company requests, then allocate physical spaces separately.</p></div><Link className="btn btn-outline-primary" href={floorHref}>Open physical floor plan</Link></header>
        <div className="stalls-event-scope">
          <label className="d-block">Event team<select id="stall-organization" className="form-select mt-2" value={organizationId} onChange={(event) => { setIsLoading(true); setOrganizationId(event.target.value); setConferenceId(""); setConferences([]); setStalls([]); setBookings([]); setForm(emptyForm); setEditingId(""); }}>{organizations.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <label className="d-block">Event<select id="stall-conference" className="form-select mt-2" value={conferenceId} onChange={(event) => { setIsLoading(true); setConferenceId(event.target.value); setStalls([]); setBookings([]); setForm(emptyForm); setEditingId(""); }}>{conferences.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? <p className="account-panel d-block" role="status">Loading exhibition workspace...</p>
          : organizations.length === 0 ? <div className="account-panel d-block stalls-empty"><h2>No organization access</h2><p>Ask a Super Admin to grant Manage stalls permission for an event team.</p></div>
          : !conferenceId ? <div className="account-panel d-block stalls-empty"><h2>Choose an event</h2><p>Select a conference above before creating booth options or reviewing requests.</p></div>
          : <>
            <div className="stalls-summary">
              <article><span>01</span><div><small>Active booth options</small><strong>{activeStalls}</strong></div></article>
              <article><span>02</span><div><small>Waiting requests</small><strong>{waitingBookings}</strong></div></article>
              <article><span>03</span><div><small>Approved exhibitors</small><strong>{approvedBookings}</strong></div></article>
              <article><span>04</span><div><small>Physical allocation</small><strong>Next step</strong></div></article>
            </div>
            <nav className="stalls-tabs" aria-label="Exhibition sections">
              <button type="button" className={activeTab === "setup" ? "active" : ""} aria-current={activeTab === "setup" ? "page" : undefined} onClick={() => setActiveTab("setup")}><span>1</span>Booth options</button>
              <button type="button" className={activeTab === "applications" ? "active" : ""} aria-current={activeTab === "applications" ? "page" : undefined} onClick={() => setActiveTab("applications")}><span>2</span>Applications <b>{waitingBookings}</b></button>
              <button type="button" className={activeTab === "allocation" ? "active" : ""} aria-current={activeTab === "allocation" ? "page" : undefined} onClick={() => setActiveTab("allocation")}><span>3</span>Allocation & operations</button>
            </nav>
            <div hidden={activeTab !== "setup"}>
              <div className="stalls-setup-layout">
                <form className="account-panel d-block stalls-create-form" onSubmit={handleSave}>
                  <div className="stalls-section-heading"><div><span className="eyebrow">{editingId ? "Edit option" : "Add option"}</span><h2>{editingId ? "Edit exhibition booth" : "Create exhibition booth"}</h2></div>{editingId && <span className="role-tag">Editing</span>}</div>
                  <fieldset disabled={isSaving}><legend className="visually-hidden">Exhibition booth details</legend>
                    <label className="d-block mb-3">Booth name or type<input className="form-control mt-2" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Example: Premium corner booth" /></label>
                    <label className="d-block mb-3">Hall or location<input className="form-control mt-2" maxLength={180} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Example: Exhibition Hall A" /></label>
                    <label className="d-block mb-3">Description and inclusions<textarea className="form-control mt-2" rows={3} required maxLength={3000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
                    <label className="d-block mb-3">Fee ({selectedConference?.currency || "USD"})<input className="form-control mt-2" type="number" min="0" step="0.01" required value={form.fee} onChange={(event) => setForm({ ...form, fee: event.target.value })} /></label>
                    <label className="d-block mb-3">Available booths (blank means unlimited)<input className="form-control mt-2" type="number" min="1" step="1" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} /></label>
                    <label className="d-block mb-3">Application deadline<input className="form-control mt-2" type="datetime-local" value={form.application_closes_at} onChange={(event) => setForm({ ...form, application_closes_at: event.target.value })} /></label>
                    <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} /><span>Show this booth on the event page</span></label>
                    <div className="d-flex flex-wrap gap-2"><button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : editingId ? "Save booth" : "Create booth option"}</button>{editingId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingId(""); setForm(emptyForm); }}>Cancel</button>}</div>
                  </fieldset>
                </form>
                <section className="stalls-options-panel">
                  <div className="stalls-section-heading"><div><span className="eyebrow">Published options</span><h2>Booth library</h2></div><span className="role-tag">{visibleStalls.length} shown</span></div>
                  <div className="stalls-filter-bar"><label>Search booths<input className="form-control mt-1" value={stallSearch} onChange={(event) => setStallSearch(event.target.value)} placeholder="Name, hall or details" /></label></div>
                  {!stalls.length ? <div className="account-panel d-block stalls-empty"><h3>Create the first booth option</h3><p>Add a named package, fee and available capacity before accepting exhibitor requests.</p></div> : !visibleStalls.length ? <div className="account-panel d-block stalls-empty"><h3>No matching booths</h3><p>Clear the search to show all booth options.</p></div> : <div className="stalls-list">{visibleStalls.map((stall) => <article className="account-panel d-block stall-card" key={stall.id}><div className="stall-card-heading"><div><span className={`role-tag ${stall.deleted_at ? "status-cancelled" : stall.is_active ? "status-published" : ""}`}>{stall.deleted_at ? "Archived" : stall.is_active ? "Active" : "Inactive"}</span><h3>{stall.name}</h3>{stall.location && <p>{stall.location}</p>}</div><span className="stall-fee">{formatFee(stall.fee_minor, stall.currency)}</span></div><p className="stall-description">{stall.description}</p><div className="stall-card-meta"><span>{stall.capacity === null ? "Unlimited capacity" : `${stall.remaining_slots} of ${stall.capacity} remaining`}</span><span>{stall.application_closes_at ? `Closes ${new Date(stall.application_closes_at).toLocaleString()}` : "No application deadline"}</span></div>{!stall.deleted_at && <div className="d-flex flex-wrap gap-2 mt-3"><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => startEditing(stall)}>Edit booth</button><button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === stall.id} onClick={() => handleArchive(stall)}>Archive</button></div>}</article>)}</div>}
                </section>
              </div>
            </div>
            <section hidden={activeTab !== "applications"}>
              <div className="stalls-section-heading"><div><span className="eyebrow">Company requests</span><h2>Booth applications</h2></div><span className="role-tag">{visibleBookings.length} shown</span></div>
              <p className="small text-secondary">Approval does not prove payment or assign a physical booth. The floor-plan page handles physical allocation separately.</p>
              <div className="stalls-filter-bar"><label>Search applications<input className="form-control mt-1" value={bookingSearch} onChange={(event) => setBookingSearch(event.target.value)} placeholder="Company, contact or booth" /></label><label>Status<select className="form-select mt-1" value={bookingStatus} onChange={(event) => setBookingStatus(event.target.value)}><option value="all">All statuses</option><option value="submitted">Waiting review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label></div>
              {!bookings.length ? <div className="account-panel d-block stalls-empty"><h3>No booth applications yet</h3><p>Approved, rejected and waiting exhibitor requests will appear here.</p></div> : !visibleBookings.length ? <div className="account-panel d-block stalls-empty"><h3>No matching applications</h3><p>Change the status or search text.</p></div> : <div className="stalls-applications-list">{visibleBookings.map((booking) => <article className="account-panel d-block stall-application-card" key={booking.id}><div className="stall-application-heading"><div><span className={`role-tag ${booking.status === "approved" ? "status-published" : booking.status === "rejected" ? "status-cancelled" : ""}`}>{booking.status}</span><h3>{booking.company_name}</h3><p>{booking.stall?.name} · {booking.contact_name} · <a href={`mailto:${booking.contact_email}`}>{booking.contact_email}</a></p></div><strong>{formatFee(booking.fee_minor, booking.currency)}</strong></div>{booking.website && <p><a href={booking.website} target="_blank" rel="noreferrer">{booking.website}</a></p>}{booking.requirements && <p className="stall-requirements">{booking.requirements}</p>}<p className="small text-secondary">Applied {new Date(booking.submitted_at).toLocaleString()} · Booking finance: {booking.payment_status}</p>{booking.decision_notes && <p className="stall-decision-feedback"><strong>Decision feedback:</strong> {booking.decision_notes}</p>}{booking.status === "submitted" && <div className="stall-application-actions"><button className="btn btn-primary" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "approved")}>Approve application</button><label>Rejection reason (required)<textarea className="form-control mt-1" rows={2} maxLength={5000} value={rejectionReasons[booking.id] || ""} onChange={(event) => setRejectionReasons((current) => ({ ...current, [booking.id]: event.target.value }))} placeholder="At least 10 characters" /></label><button className="btn btn-outline-danger" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "rejected")}>Reject application</button></div>}</article>)}</div>}
            </section>
            <section hidden={activeTab !== "allocation"}>
              <div className="stalls-section-heading"><div><span className="eyebrow">Next steps</span><h2>Physical allocation & operations</h2></div></div>
              <div className="stalls-allocation-grid"><article className="account-panel d-block"><span className="eyebrow">Step 1</span><h3>Map the exhibition hall</h3><p>Create floors and physical booth positions. A floor plan can be used only after matching the configured stall options.</p><Link className="btn btn-primary" href={floorHref}>Open floor maps</Link></article><article className="account-panel d-block"><span className="eyebrow">Step 2</span><h3>Approve and allocate</h3><p>Review exhibitor applications, approve eligible companies, then assign a non-overlapping physical booth.</p><button type="button" className="btn btn-outline-primary" onClick={() => setActiveTab("applications")}>Review applications</button></article><article className="account-panel d-block"><span className="eyebrow">Step 3</span><h3>Manage payment & operations</h3><p>Approval creates the booking record only. Verify money and manage invoices in Finance; branding and staff are handled per approved booking.</p><Link className="btn btn-outline-primary" href="/admin/finance">Open finance</Link></article></div>
            </section>
          </>}
      </section>
    </main>
  );
}
