"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { allocationTiers } from "@/services/exhibition-input";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getConferences, getOrganizations } from "@/services/conferences";
import {
  archiveSponsorPackage,
  decideSponsorBooking,
  getSponsorBookings,
  getSponsorPackages,
  saveSponsorPackage,
} from "@/services/sponsors";

const initialForm = {
  name: "",
  tier: "",
  allocation_tier: "",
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

export default function SponsorsAdminPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [packages, setPackages] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(initialForm);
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
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;

    let active = true;
    Promise.all([
      getSponsorPackages(organizationId, conferenceId),
      getSponsorBookings(organizationId, conferenceId),
    ])
      .then(([packagePage, bookingPage]) => {
        if (!active) return;
        setPackages(packagePage.data);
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
    const [packagePage, bookingPage] = await Promise.all([
      getSponsorPackages(organizationId, conferenceId),
      getSponsorBookings(organizationId, conferenceId),
    ]);
    setPackages(packagePage.data);
    setBookings(bookingPage.data);
  }

  function startEditing(item) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      tier: item.tier || "",
      allocation_tier: item.allocation_tier || "",
      description: item.description,
      fee: (item.fee_minor / 100).toFixed(2),
      capacity: item.capacity ?? "",
      is_active: item.is_active,
      application_closes_at: item.application_closes_at
        ? new Date(new Date(item.application_closes_at).getTime() - new Date(item.application_closes_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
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
      await saveSponsorPackage(organizationId, conferenceId, {
        name: form.name.trim(),
        tier: form.tier.trim() || null,
        allocation_tier: form.allocation_tier || null,
        description: form.description.trim(),
        fee_minor: Math.round(Number(form.fee) * 100),
        capacity: form.capacity === "" ? null : Number(form.capacity),
        is_active: form.is_active,
        application_closes_at: toApiDate(form.application_closes_at),
      }, editingId || null);
      setNotice(editingId ? "Sponsor package updated." : "Sponsor package created.");
      setForm(initialForm);
      setEditingId("");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchive(item) {
    if (!window.confirm(`Archive ${item.name}? Existing applications will be retained.`)) return;
    setSavingId(item.id);
    setError("");
    setNotice("");
    try {
      await archiveSponsorPackage(organizationId, conferenceId, item.id);
      setNotice(`${item.name} archived.`);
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
      await decideSponsorBooking(organizationId, conferenceId, booking.id, decision, notes?.trim() || null);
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
            <span className="eyebrow">PARTNER WORKSPACE</span>
            <h1>Manage sponsors</h1>
            <p className="text-secondary mb-0">Manage package availability and review partnership applications.</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <div>
              <label className="form-label" htmlFor="sponsor-organization">Event team</label>
              <select id="sponsor-organization" className="form-select" value={organizationId} onChange={(event) => {
                setIsLoading(true);
                setOrganizationId(event.target.value);
                setConferenceId("");
                setConferences([]);
                setPackages([]);
                setBookings([]);
                setForm(initialForm);
                setEditingId("");
                setError("");
                setNotice("");
              }}>
                {organizations.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="sponsor-conference">Event</label>
              <select id="sponsor-conference" className="form-select" value={conferenceId} onChange={(event) => {
                setIsLoading(true);
                setConferenceId(event.target.value);
                setPackages([]);
                setBookings([]);
                setForm(initialForm);
                setEditingId("");
                setError("");
                setNotice("");
              }}>
                {conferences.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </div>
          </div>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading partner workspace...</p></div>
        ) : organizations.length === 0 ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a sponsor management workspace.</p></div></div>
        ) : !conferenceId ? (
          <div className="account-panel"><div><h2>No conferences available</h2><p>Create a conference before managing sponsor packages.</p></div></div>
        ) : (
          <>
            <section className="account-panel d-block mb-4">
              <h2 className="h4">{editingId ? "Edit package" : "Create sponsor package"}</h2>
              <form className="row g-3 mt-1" onSubmit={handleSave}>
                <div className="col-12"><label className="form-label" htmlFor="allocation-tier">Verified booth-allocation tier</label><select id="allocation-tier" className="form-select" value={form.allocation_tier} onChange={(event) => setForm({ ...form, allocation_tier: event.target.value })}><option value="">Unconfigured — general exhibitor priority</option>{Object.entries(allocationTiers).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select><p className="small text-secondary">Separate from the display tier. Set before the first sponsor application; it locks afterward. Only an approved same-account/company sponsorship grants this booth priority. Existing packages are not automatically reclassified.</p></div>
                <div className="admin-form-section"><h3>1. Package details</h3><p>Describe what the sponsor receives. These details appear on the event page.</p></div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="package-name">Package name</label>
                  <input id="package-name" className="form-control" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="package-tier">Tier (optional)</label>
                  <input id="package-tier" className="form-control" maxLength={80} value={form.tier} onChange={(event) => setForm({ ...form, tier: event.target.value })} placeholder="e.g. Gold" />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="package-description">Package benefits and details</label>
                  <textarea id="package-description" className="form-control" rows={3} required maxLength={3000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
                </div>
                <div className="admin-form-section"><h3>2. Fee, availability &amp; deadline</h3><p>Enter the full fee, not cents. Deadlines use your browser timezone and must be no later than the event starts.</p></div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="package-fee">Fee ({selectedConference?.currency || "USD"})</label>
                  <input id="package-fee" className="form-control" type="number" min="0" step="0.01" required value={form.fee} onChange={(event) => setForm({ ...form, fee: event.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="package-capacity">Available slots (blank means unlimited)</label>
                  <input id="package-capacity" className="form-control" type="number" min="1" step="1" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="package-deadline">Application deadline</label>
                  <input id="package-deadline" className="form-control" type="datetime-local" value={form.application_closes_at} onChange={(event) => setForm({ ...form, application_closes_at: event.target.value })} />
                </div>
                <div className="col-12 form-check ms-2">
                  <input id="package-active" className="form-check-input" type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />
                  <label className="form-check-label" htmlFor="package-active">Publish this package for applications</label>
                </div>
                <div className="col-12 d-flex gap-2">
                  <button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : editingId ? "Save package" : "Create package"}</button>
                  {editingId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingId(""); setForm(initialForm); }}>Cancel edit</button>}
                </div>
              </form>
            </section>

            <section className="mb-5">
              <h2 className="h4 mb-3">Packages</h2>
              {packages.length === 0 ? <div className="account-panel">Create a package to publish a sponsor opportunity.</div> : (
                <div className="d-grid gap-2">
                  {packages.map((item) => (
                    <article className="account-panel" key={item.id}>
                      <div>
                        <span className={`role-tag ${item.archived_at ? "status-cancelled" : item.is_active ? "status-published" : ""}`}>{item.archived_at ? "archived" : item.is_active ? "active" : "draft"}</span>
                        <h3 className="h5 mt-2 mb-1">{item.name}{item.tier ? ` · ${item.tier}` : ""}</h3>
                        <p className="text-secondary mb-1">{item.description}</p>
                        <small className="text-secondary">{formatFee(item.fee_minor, item.currency)} · {item.capacity === null ? "Unlimited slots" : `${item.approved_bookings_count} / ${item.capacity} approved`}</small>
                      </div>
                      {!item.archived_at && (
                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => startEditing(item)}>Edit</button>
                          <button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === item.id} onClick={() => handleArchive(item)}>Archive</button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="h4 mb-3">Applications</h2>
              <p className="small text-secondary">Approval allocates a package slot and creates a saved-price booking invoice, not a payment. Authorized finance staff verify received payments separately.</p>
              {bookings.length === 0 ? <div className="account-panel">Submitted sponsor applications will appear here.</div> : (
                <div className="d-grid gap-3">
                  {bookings.map((booking) => (
                    <article className="account-panel" key={booking.id}>
                      <div className="w-100">
                        <span className={`role-tag ${booking.status === "approved" ? "status-published" : booking.status === "rejected" ? "status-cancelled" : ""}`}>{booking.status}</span>
                        <h3 className="h5 mt-2 mb-1">{booking.company_name} · {booking.package.name}</h3>
                        <p className="mb-1">{booking.contact_name} · <a href={`mailto:${booking.contact_email}`}>{booking.contact_email}</a></p>
                        {booking.website && <p className="mb-1"><a href={booking.website} target="_blank" rel="noreferrer">{booking.website}</a></p>}
                        {booking.requirements && <p className="text-secondary mb-1">{booking.requirements}</p>}
                        <small className="text-secondary">{formatFee(booking.fee_minor, booking.currency)} · {new Date(booking.submitted_at).toLocaleString()} · Payment not integrated</small>
                        {booking.decision_notes && <p className="small text-secondary mt-2 mb-0">Decision notes: {booking.decision_notes}</p>}
                      </div>
                      {booking.status === "submitted" && (
                        <div className="d-flex flex-wrap gap-2">
                          <button className="btn btn-sm btn-primary" type="button" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "approved")}>{savingId === booking.id ? "Saving..." : "Approve"}</button>
                          <button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "rejected")}>Reject</button>
                        </div>
                      )}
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
