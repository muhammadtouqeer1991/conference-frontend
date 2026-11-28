"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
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
    const notes = decision === "rejected"
      ? window.prompt("Provide a reason for rejecting this application (at least 10 characters).")
      : null;
    if (decision === "rejected" && notes === null) return;
    if (decision === "rejected" && notes.trim().length < 10) {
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

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="navbar-brand d-flex align-items-center gap-2" href="/admin">
          <span className="brand-mark"><AppIcon name="heart-pulse" /></span>
          <span>MedConf<span className="brand-dot">.</span></span>
        </Link>
        <Link className="btn btn-outline-secondary" href="/admin">Dashboard</Link>
      </header>
      <section className="workspace-content container">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <span className="eyebrow">EXHIBITION WORKSPACE</span>
            <h1>Exhibition booths</h1>
            <Link className="btn btn-outline-primary mb-3" href="/admin/floor-plans">Physical floor maps & allocation</Link>
            <p className="text-secondary mb-0">Manage booth availability and review exhibitor applications. Approval creates a booking invoice; finance staff record verified payments separately. Online payments are not integrated.</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <div>
              <label className="form-label" htmlFor="stall-organization">Event team</label>
              <select id="stall-organization" className="form-select" value={organizationId} onChange={(event) => {
                setIsLoading(true);
                setOrganizationId(event.target.value);
                setConferenceId("");
                setConferences([]);
                setStalls([]);
                setBookings([]);
                setForm(emptyForm);
                setEditingId("");
              }}>
                {organizations.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="stall-conference">Event</label>
              <select id="stall-conference" className="form-select" value={conferenceId} onChange={(event) => {
                setIsLoading(true);
                setConferenceId(event.target.value);
                setStalls([]);
                setBookings([]);
                setForm(emptyForm);
                setEditingId("");
              }}>
                {conferences.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </div>
          </div>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading exhibition workspace...</p></div>
        ) : organizations.length === 0 ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a stall management workspace.</p></div></div>
        ) : !conferenceId ? (
          <div className="account-panel"><div><h2>No conferences available</h2><p>Create a conference before managing exhibition stalls.</p></div></div>
        ) : (
          <>
            <section className="account-panel d-block mb-4">
              <h2 className="h4">{editingId ? "Edit exhibition booth" : "Add exhibition booth"}</h2>
              <form className="row g-3 mt-1" onSubmit={handleSave}>
                <div className="admin-form-section"><h3>1. Booth details</h3><p>Tell exhibitors where the booth is and what is included.</p></div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="stall-name">Booth name or type</label>
                  <input id="stall-name" className="form-control" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="stall-location">Hall or location</label>
                  <input id="stall-location" className="form-control" maxLength={180} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="e.g. Exhibition Hall A" />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="stall-description">Description and inclusions</label>
                  <textarea id="stall-description" className="form-control" rows={3} required maxLength={3000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
                </div>
                <div className="admin-form-section"><h3>2. Fee, availability &amp; deadline</h3><p>Enter the full fee, not cents. Deadlines use your browser timezone and must be no later than the event starts.</p></div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="stall-fee">Fee ({selectedConference?.currency || "USD"})</label>
                  <input id="stall-fee" className="form-control" type="number" min="0" step="0.01" required value={form.fee} onChange={(event) => setForm({ ...form, fee: event.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="stall-capacity">Available booths (blank means unlimited)</label>
                  <input id="stall-capacity" className="form-control" type="number" min="1" step="1" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="stall-deadline">Application deadline</label>
                  <input id="stall-deadline" className="form-control" type="datetime-local" value={form.application_closes_at} onChange={(event) => setForm({ ...form, application_closes_at: event.target.value })} />
                </div>
                <div className="col-12 form-check ms-2">
                  <input id="stall-active" className="form-check-input" type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />
                  <label className="form-check-label" htmlFor="stall-active">Show this booth on the event page for requests</label>
                </div>
                <div className="col-12 d-flex gap-2">
                  <button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : editingId ? "Save booth" : "Add booth"}</button>
                  {editingId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingId(""); setForm(emptyForm); }}>Cancel</button>}
                </div>
              </form>
            </section>

            <section className="account-panel d-block mb-4">
              <h2 className="h4">Available booth options</h2>
              {stalls.length === 0 ? <p className="text-secondary mb-0">No exhibition stalls created for this conference.</p> : (
                <div className="d-grid gap-3">
                  {stalls.map((stall) => (
                    <article className="border rounded-3 p-3" key={stall.id}>
                      <div className="d-flex flex-wrap justify-content-between gap-3">
                        <div>
                          <h3 className="h5 mb-1">{stall.name} {stall.deleted_at && <span className="role-tag">archived</span>}</h3>
                          {stall.location && <p className="text-secondary mb-1">{stall.location}</p>}
                          <p className="mb-1">{stall.description}</p>
                          <small className="text-secondary">{formatFee(stall.fee_minor, stall.currency)} · {stall.capacity === null ? "Unlimited capacity" : `${stall.remaining_slots} of ${stall.capacity} booths remaining`}</small>
                        </div>
                        {!stall.deleted_at && <div className="d-flex gap-2 align-items-start"><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => startEditing(stall)}>Edit</button><button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === stall.id} onClick={() => handleArchive(stall)}>Archive</button></div>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="account-panel d-block">
              <h2 className="h4">Review booth requests</h2>
              {bookings.length === 0 ? <p className="text-secondary mb-0">Applications will appear here.</p> : (
                <div className="d-grid gap-3">
                  {bookings.map((booking) => (
                    <article className="border rounded-3 p-3" key={booking.id}>
                      <div className="d-flex flex-wrap justify-content-between gap-3">
                        <div>
                          <span className={`role-tag ${booking.status === "approved" ? "status-published" : booking.status === "rejected" ? "status-cancelled" : ""}`}>{booking.status}</span>
                          <h3 className="h5 mt-2 mb-1">{booking.stall.name} · {booking.company_name}</h3>
                          <p className="mb-1">{booking.contact_name} · {booking.contact_email}</p>
                          {booking.website && <p className="mb-1"><a href={booking.website} target="_blank" rel="noreferrer">{booking.website}</a></p>}
                          {booking.requirements && <p className="text-secondary mb-1">{booking.requirements}</p>}
                          <small className="text-secondary">{formatFee(booking.fee_minor, booking.currency)} · Applied {new Date(booking.submitted_at).toLocaleDateString()}</small>
                          {booking.decision_notes && <p className="text-secondary mt-2 mb-0">{booking.decision_notes}</p>}
                          <p className="small text-secondary mt-2 mb-0">Booking finance: {booking.payment_status}. Approval and physical allocation do not prove payment; use Invoices &amp; payments for verified transaction records.</p>
                        </div>
                        {booking.status === "submitted" && <div className="d-flex align-items-start gap-2"><button className="btn btn-sm btn-primary" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "approved")}>Approve</button><button className="btn btn-sm btn-outline-danger" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "rejected")}>Reject</button></div>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
