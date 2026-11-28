"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { parseGroupEmails } from "@/services/registration-group-input";

export default function ExhibitorOperations({ base = "" }) {
  const [bookings, setBookings] = useState(null);
  const [bookingId, setBookingId] = useState("");
  const [emails, setEmails] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [kind, setKind] = useState("logo");
  const [file, setFile] = useState(null);
  const [assetId, setAssetId] = useState("");
  const [decision, setDecision] = useState("approved");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const booking = bookings?.find((row) => row.id === bookingId);
  useEffect(() => {
    let active = true;
    api.get(base ? `${base}/exhibitor-operations` : "/exhibitor-operations/mine").then((response) => {
      if (!active) return;
      setBookings(response.data.data);
      setBookingId((current) => response.data.data.some((row) => row.id === current) ? current : response.data.data[0]?.id || "");
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, revision]);
  async function act(work, message) {
    setBusy(true); setError(""); setNotice("");
    try { await work(); setRevision((current) => current + 1); setNotice(message); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  function invite(e) {
    e.preventDefault();
    act(async () => {
      await api.post(`/stall-bookings/${bookingId}/staff-invitations`, { emails: parseGroupEmails(emails), confirmed });
      setEmails(""); setConfirmed(false);
    }, "Staff invitations saved. Attendees accept from My registration groups using their own accounts and consent.");
  }
  function upload(e) {
    e.preventDefault();
    const form = e.currentTarget;
    act(async () => {
      const payload = new FormData(); payload.append("kind", kind); payload.append("file", file);
      await api.post(`/stall-bookings/${bookingId}/branding-assets`, payload);
      form.reset(); setFile(null); setKind("logo");
    }, "New private branding version uploaded for organizer review. Existing approvals are unchanged.");
  }
  function review(e) {
    e.preventDefault();
    act(async () => {
      await api.post(`${base}/branding-assets/${assetId}/decision`, { decision, reason: reason.trim(), confirmed });
      setAssetId(""); setReason(""); setConfirmed(false);
    }, "Branding review saved. This does not publish the file or grant attendee access.");
  }
  async function download(asset) {
    await act(async () => {
      const response = await api.get(`/branding-assets/${asset.id}/download`, { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = asset.original_name;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "Private asset downloaded.");
  }
  return <section className="account-panel d-block my-4">
    <h2 className="h4">Exhibitor staff & private branding</h2>
    <p>Staff invitations require an approved active stall booking, not a physical allocation. Each attendee uses their own account, selected category, consent and normal approval/payment rules. No automatic fee waiver, role or booth/gate access. Existing group limits apply: 50 invitations per batch, 500 per booking.</p>
    <p>PNG/JPEG or PDF, maximum 10MB per file. Uploads close at event start; organizer review closes at event end. Versions and decisions remain recorded; files are never publicly published here.</p>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!bookings ? !error && <p role="status">Loading staff and branding...</p> : <>
      <label className="d-block mb-3">Exhibitor booking<select className="form-select" value={bookingId} disabled={busy} onChange={(e) => { setBookingId(e.target.value); setAssetId(""); setConfirmed(false); }}>{!bookings.length && <option value="">No bookings available</option>}{bookings.map((row) => <option key={row.id} value={row.id}>{row.company_name} / {row.conference_name} / {row.status}</option>)}</select></label>
      {booking && <>
        {!base && <div className="row g-3"><form className="col-lg-6" onSubmit={invite}><fieldset disabled={busy || booking.status !== "approved"}><legend className="h5">Invite staff</legend>
          <label className="d-block">Email addresses (one per line)<textarea className="form-control" required value={emails} onChange={(e) => setEmails(e.target.value)} /></label>
          <label className="d-flex gap-2 my-2"><input required type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I am sending invitations, not registering or consenting for attendees.</label><button className="btn btn-primary">Send staff invitations</button>
        </fieldset></form><form className="col-lg-6" onSubmit={upload}><fieldset disabled={busy || booking.status !== "approved"}><legend className="h5">Upload a new branding version</legend>
          <label className="d-block">Asset purpose<select className="form-select" value={kind} onChange={(e) => setKind(e.target.value)}><option value="logo">Logo</option><option value="artwork">Artwork</option></select></label>
          <label className="d-block my-2">PNG/JPEG/PDF file<input className="form-control" type="file" required accept=".png,.jpg,.jpeg,.pdf" onChange={(e) => setFile(e.target.files[0] || null)} /></label><button className="btn btn-primary">Upload for review</button>
        </fieldset></form></div>}
        {booking.group && <div className="mt-3"><h3 className="h5">Staff group {booking.group.reference}</h3><p><Link href={base ? "/admin/registration-groups" : "/my-registration-groups"}>Manage invitations / attendee consent</Link></p>
          {booking.group.invitations.map((row) => <p key={row.email}>{row.email}: {row.status}{row.registration_status ? ` / application ${row.registration_status} / ${row.registration_number}` : ""}</p>)}</div>}
        <h3 className="h5 mt-3">Branding version history</h3>{!booking.assets.length && <p>No branding uploaded for this booking.</p>}
        {booking.assets.map((asset) => <article className="border-bottom py-2" key={asset.id}><p>{asset.kind} v{asset.version} / {asset.original_name} / {asset.status} / {Math.ceil(asset.size_bytes / 1024)}KB</p>
          {asset.decision_reason && <p>Review: {asset.decision_reason}</p>}<button disabled={busy} className="btn btn-outline-secondary btn-sm" onClick={() => download(asset)}>Download private file</button>
          {base && asset.status === "submitted" && <button disabled={busy} className="btn btn-outline-primary btn-sm ms-2" onClick={() => { setAssetId(asset.id); setReason(""); setConfirmed(false); }}>Review {asset.kind} v{asset.version}</button>}
        </article>)}
        {base && assetId && <form className="mt-3" onSubmit={review}><fieldset disabled={busy}><legend className="h5">Review selected version</legend><label className="d-block">Decision<select className="form-select" value={decision} onChange={(e) => setDecision(e.target.value)}><option value="approved">Approve</option><option value="rejected">Reject</option></select></label>
          <label className="d-block">Review reason<textarea className="form-control" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <label className="d-flex gap-2 my-2"><input required type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />Confirm this immutable private version decision.</label><button className="btn btn-primary">Save branding decision</button>
        </fieldset></form>}
      </>}
    </>}
  </section>;
}
