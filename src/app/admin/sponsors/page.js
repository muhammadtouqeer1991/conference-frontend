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

function deadlineBeforeEventStart(startsAt) {
  if (!startsAt) return "";
  const start = new Date(startsAt);
  if (!Number.isFinite(start.getTime())) return "";
  start.setMinutes(start.getMinutes() - 1);
  return new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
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
  const [activeTab, setActiveTab] = useState("packages");
  const [packageSearch, setPackageSearch] = useState("");
  const [applicationSearch, setApplicationSearch] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("submitted");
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
    if (form.application_closes_at && selectedConference?.starts_at) {
      const closesAt = new Date(form.application_closes_at).getTime();
      const conferenceStartsAt = new Date(selectedConference.starts_at).getTime();
      if (Number.isFinite(closesAt) && Number.isFinite(conferenceStartsAt) && closesAt >= conferenceStartsAt) {
        setError("The sponsor application deadline must be before the conference starts.");
        setNotice("");
        return;
      }
    }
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
    const notes = decision === "rejected" ? rejectionReasons[booking.id]?.trim() || "" : null;
    if (decision === "rejected" && notes.length < 10) {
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

  const activePackages = packages.filter((item) => item.is_active && !item.archived_at).length;
  const submittedBookings = bookings.filter((booking) => booking.status === "submitted").length;
  const approvedBookings = bookings.filter((booking) => booking.status === "approved").length;
  const visiblePackages = packages.filter((item) => {
    const term = packageSearch.trim().toLowerCase();
    return !term || [item.name, item.tier, item.description].filter(Boolean).some((value) => String(value).toLowerCase().includes(term));
  });
  const visibleBookings = bookings.filter((booking) => {
    const term = applicationSearch.trim().toLowerCase();
    const statusMatches = applicationStatus === "all" || booking.status === applicationStatus;
    return statusMatches && (!term || [booking.company_name, booking.contact_name, booking.contact_email, booking.package?.name]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(term)));
  });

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
        <header className="sponsors-page-heading">
          <div><span className="eyebrow">Sponsorship operations</span><h1>Sponsors & packages</h1><p>Create public packages and review company applications without recording payments here.</p></div>
          {selectedConference && <span className="role-tag">{selectedConference.name}</span>}
        </header>
        <div className="sponsors-event-scope">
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
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading partner workspace...</p></div>
        ) : organizations.length === 0 ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a sponsor management workspace.</p></div></div>
        ) : !conferenceId ? (
          <div className="account-panel"><div><h2>No conferences available</h2><p>Create a conference before managing sponsor packages.</p></div></div>
        ) : (
          <div className="sponsors-workspace">
            <div className="sponsors-summary">
              <article><span>01</span><div><small>Active packages</small><strong>{activePackages}</strong></div></article>
              <article><span>02</span><div><small>Waiting applications</small><strong>{submittedBookings}</strong></div></article>
              <article><span>03</span><div><small>Approved partners</small><strong>{approvedBookings}</strong></div></article>
              <article><span>04</span><div><small>Invoice step</small><strong>Separate</strong></div></article>
            </div>
            <nav className="sponsors-tabs" aria-label="Sponsor management sections">
              <button type="button" className={activeTab === "packages" ? "active" : ""} aria-current={activeTab === "packages" ? "page" : undefined} onClick={() => setActiveTab("packages")}><span>1</span>Package setup</button>
              <button type="button" className={activeTab === "applications" ? "active" : ""} aria-current={activeTab === "applications" ? "page" : undefined} onClick={() => setActiveTab("applications")}><span>2</span>Applications <b>{submittedBookings}</b></button>
            </nav>
            <div className="sponsors-package-tab" hidden={activeTab !== "packages"}>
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
                <div className="admin-form-section"><h3>2. Fee, availability &amp; deadline</h3><p>Enter the full fee, not cents. Deadlines use your browser timezone and must be before the event starts{selectedConference?.starts_at ? ` (${new Date(selectedConference.starts_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: selectedConference.timezone })} ${selectedConference.timezone})` : ""}. Leave blank for no deadline.</p></div>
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
                  {selectedConference?.starts_at && <button className="btn btn-sm btn-outline-secondary mt-2" type="button" onClick={() => setForm({ ...form, application_closes_at: deadlineBeforeEventStart(selectedConference.starts_at) })}>Close one minute before event starts</button>}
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
              <div className="sponsors-section-heading"><div><span className="eyebrow">Published opportunities</span><h2>Packages</h2></div><span className="role-tag">{visiblePackages.length} shown</span></div>
              <div className="sponsors-filter-bar"><label>Search packages<input className="form-control mt-1" value={packageSearch} onChange={(event) => setPackageSearch(event.target.value)} placeholder="Name, tier or benefits" /></label></div>
              {packages.length === 0 ? <div className="account-panel sponsors-empty">Create a package to publish a sponsor opportunity.</div> : !visiblePackages.length ? <div className="account-panel sponsors-empty">No packages match this search.</div> : (
                <div className="d-grid gap-2">
                  {visiblePackages.map((item) => (
                    <article className="account-panel sponsor-package-card" key={item.id}>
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
            </div>
            <section hidden={activeTab !== "applications"}>
              <div className="sponsors-section-heading"><div><span className="eyebrow">Company requests</span><h2>Applications</h2></div><span className="role-tag">{visibleBookings.length} shown</span></div>
              <p className="small text-secondary">Approval allocates a package slot and creates a saved-price booking invoice, not a payment. Authorized finance staff verify received payments separately.</p>
              <div className="sponsors-filter-bar"><label>Search applications<input className="form-control mt-1" value={applicationSearch} onChange={(event) => setApplicationSearch(event.target.value)} placeholder="Company, contact or package" /></label><label>Status<select className="form-select mt-1" value={applicationStatus} onChange={(event) => setApplicationStatus(event.target.value)}><option value="all">All statuses</option><option value="submitted">Waiting review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label></div>
              {bookings.length === 0 ? <div className="account-panel sponsors-empty">Submitted sponsor applications will appear here.</div> : !visibleBookings.length ? <div className="account-panel sponsors-empty">No applications match these filters.</div> : (
                <div className="d-grid gap-3">
                  {visibleBookings.map((booking) => (
                    <article className="account-panel sponsor-application-card" key={booking.id}>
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
                        <div className="sponsor-application-actions">
                          <button className="btn btn-sm btn-primary" type="button" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "approved")}>{savingId === booking.id ? "Saving..." : "Approve & allocate slot"}</button>
                          <label className="d-block">Rejection reason (required)<textarea className="form-control mt-1" rows={2} maxLength={5000} value={rejectionReasons[booking.id] || ""} onChange={(event) => setRejectionReasons((current) => ({ ...current, [booking.id]: event.target.value }))} placeholder="At least 10 characters" /></label>
                          <button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === booking.id} onClick={() => handleDecision(booking, "rejected")}>Reject application</button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
