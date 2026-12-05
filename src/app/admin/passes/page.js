"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { eventPath, getAllRecords } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { api } from "@/services/api";
import AppIcon from "@/components/AppIcon";

export default function PassesPage() {
  const scope = useAdminEventScope();
  return <PassWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function PassWorkspace({ scope }) {
  const [passes, setPasses] = useState([]);
  const [selected, setSelected] = useState([]);
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [types, setTypes] = useState([]);
  const [typeForm, setTypeForm] = useState({ name: "", is_active: true });
  const [editingTypeId, setEditingTypeId] = useState("");
  const [managingId, setManagingId] = useState("");
  const [action, setAction] = useState("type");
  const [typeId, setTypeId] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const canView = scope.can("registrations.view");
  const canManage = scope.can("passes.manage");
  useEffect(() => {
    if (!scope.eventId || !canView) return;
    let active = true;
    Promise.all([getAllRecords(`${eventPath(scope.teamId, scope.eventId)}/passes`), api.get(`${eventPath(scope.teamId, scope.eventId)}/pass-types`)]).then(([rows, response]) => { if (active) { setPasses(rows); setTypes(response.data.data); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope.teamId, scope.eventId, canView, revision]);
  async function saveType(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const path = `${eventPath(scope.teamId, scope.eventId)}/pass-types`;
      if (editingTypeId) await api.put(`${path}/${encodeURIComponent(editingTypeId)}`, typeForm);
      else await api.post(path, typeForm);
      setTypeForm({ name: "", is_active: true }); setEditingTypeId(""); setRevision((value) => value + 1);
      setNotice("Pass type saved. Existing badge labels remain unchanged; assign a label to a pass explicitly.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  async function manage(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      await api.post(`${eventPath(scope.teamId, scope.eventId)}/passes/${encodeURIComponent(managingId)}/manage`, { action, reason, confirmed, pass_type_id: typeId || null });
      setManagingId(""); setSelected([]); setRevision((value) => value + 1);
      setNotice(action === "replace" ? "QR replaced. The old QR is invalid immediately. Reopen and print the updated card; previously opened cards or printouts must be discarded." : action === "revoke" ? "Pass revoked. It cannot be scanned or printed for entry. No payment or refund was recorded." : "Badge label updated. Gate and session access is unchanged.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  const visible = passes.filter((pass) => (!status || pass.status === status)
    && `${pass.attendee_name} ${pass.registration_number}`.toLowerCase().includes(search.trim().toLowerCase()));
  const printable = passes.filter((pass) => pass.status === "active" && selected.includes(pass.id));
  const activeCount = passes.filter((pass) => pass.status === "active").length;
  const enteredCount = passes.filter((pass) => Boolean(pass.checked_in_at)).length;
  const revokedCount = passes.filter((pass) => pass.status === "revoked").length;
  return <main className="workspace-page">
    <div className="pass-screen"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/admin/registrations">Registrations</Link></header><section className="workspace-content container">
      <div className="passes-page-heading"><div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> ENTRY PASSES</p><h1>Passes & badges</h1><p>Find approved passes, print cards and manage QR/badge status.</p></div><Link className="btn btn-outline-secondary" href="/admin/attendance">Open gate check-in</Link></div>
      <div className="passes-summary-grid">
        <article><span><AppIcon name="qrcode" /></span><div><small>Active passes</small><strong>{activeCount}</strong></div></article>
        <article><span><AppIcon name="shield-halved" /></span><div><small>Entered</small><strong>{enteredCount}</strong></div></article>
        <article><span><AppIcon name="circle-info" /></span><div><small>Revoked</small><strong>{revokedCount}</strong></div></article>
      </div>
      <AdminEventScope scope={scope} disabled={saving} />
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {scope.teamId && !scope.loading && !canView && <p role="alert">You need View registrations permission for this team.</p>}
      {scope.eventId && canView && <>
      {canManage && <details className="account-panel d-block mb-4"><summary className="passes-section-summary"><strong>Badge types</strong><span>Labels, not account roles or gate permissions</span></summary>
        <form onSubmit={saveType}><fieldset disabled={saving || loading}><legend className="visually-hidden">Pass type details</legend><div className="d-flex flex-wrap align-items-end gap-3">
          <label>Pass type name<input className="form-control mt-2" required maxLength={80} value={typeForm.name} onChange={(event) => setTypeForm({ ...typeForm, name: event.target.value })} /></label>
          <label className="d-flex gap-2"><input type="checkbox" checked={typeForm.is_active} onChange={(event) => setTypeForm({ ...typeForm, is_active: event.target.checked })} />Available for new assignments</label><button className="btn btn-primary">Save pass type</button>
          {editingTypeId && <button type="button" className="btn btn-outline-secondary" onClick={() => { setEditingTypeId(""); setTypeForm({ name: "", is_active: true }); }}>Cancel type edit</button>}
        </div></fieldset></form>
        <ul className="mt-3">{types.map((type) => <li key={type.id}>{type.name} / {type.is_active ? "Active" : "Inactive"} <button className="btn btn-link btn-sm" disabled={saving} onClick={() => { setEditingTypeId(type.id); setTypeForm({ name: type.name, is_active: type.is_active }); }}>Edit {type.name}</button></li>)}</ul>
      </details>}
      {canManage && managingId && <form className="account-panel d-block mb-4" onSubmit={manage}><h2>Manage selected pass</h2><p>{passes.find((pass) => pass.id === managingId)?.attendee_name}. Changes are allowed only before gate entry/certificate issuance. QR replacement preserves the registration, invoice and pass identity; revocation does not issue a refund.</p><fieldset disabled={saving}><legend className="visually-hidden">Pass action</legend>
        <label className="d-block mb-3">Action<select className="form-select mt-2" value={action} onChange={(event) => { setAction(event.target.value); setConfirmed(false); }}><option value="type">Assign badge label</option><option value="replace">Replace QR — invalidate old code</option><option value="revoke">Revoke unused pass</option></select></label>
        {action === "type" && <label className="d-block mb-3">Badge label<select className="form-select mt-2" value={typeId} onChange={(event) => setTypeId(event.target.value)}><option value="">Default Delegate</option>{types.map((type) => <option key={type.id} value={type.id} disabled={!type.is_active}>{type.name}{!type.is_active ? " (Inactive — choose another label)" : ""}</option>)}</select></label>}
        {action === "revoke" && <p role="note">Revocation cannot be undone from this screen. The registration and invoice remain unchanged, and no refund is recorded.</p>}
        <label className="d-block mb-3">Reason<input className="form-control mt-2" required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I confirm this change and understand old printouts must be replaced after a QR change.</label>
        <button className="btn btn-primary" disabled={!confirmed || (action === "type" && typeId && !types.some((type) => type.id === typeId && type.is_active))}>Apply pass change</button><button className="btn btn-outline-secondary ms-2" type="button" onClick={() => setManagingId("")}>Cancel pass change</button>
      </fieldset></form>}
      <div className="passes-filter-bar">
        <label>Search attendee / reference<input className="form-control" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label>Pass status<select className="form-select" value={status} onChange={(event) => setStatus(event.target.value)}><option value="active">Active passes</option><option value="revoked">Revoked passes</option><option value="">All passes</option></select></label>
      </div>
      <div className="d-flex flex-wrap gap-2 mb-3"><button className="btn btn-outline-secondary" disabled={loading || saving} onClick={() => setSelected(visible.filter((pass) => pass.status === "active").map((pass) => pass.id))}>Select visible active passes</button><button className="btn btn-outline-secondary" onClick={() => setSelected([])}>Clear selection</button><button className="btn btn-primary" disabled={!printable.length || saving || loading} onClick={() => window.print()}>Print selected badges ({printable.length})</button></div>
      {loading ? <p role="status">Loading passes...</p> : visible.length === 0 ? <p>No passes match this view.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Print</th><th>Attendee</th><th>Reference / category</th><th>Pass / entry status</th><th>Card</th></tr></thead><tbody>
        {visible.map((pass) => <tr key={pass.id}><td><input type="checkbox" aria-label={`Select badge for ${pass.attendee_name}`} disabled={pass.status !== "active" || saving} checked={selected.includes(pass.id)} onChange={(event) => setSelected(event.target.checked ? [...selected, pass.id] : selected.filter((id) => id !== pass.id))} /></td><td><strong>{pass.attendee_name}</strong></td><td>{pass.registration_number}<br />{pass.category}<br />Badge: {pass.type_label}</td><td>{pass.status} / QR version {pass.qr_version}<br />{pass.checked_in_at ? `Entered: ${new Date(pass.checked_in_at).toLocaleString()}` : "Not entered"}{pass.revocation_reason && <p>{pass.revocation_reason}</p>}</td><td>{pass.status === "active" && <Link href={`/passes/${encodeURIComponent(pass.id)}`}>View / print entry card</Link>}{canManage && pass.status === "active" && !pass.checked_in_at && <button className="btn btn-outline-secondary btn-sm d-block mt-2" disabled={saving} onClick={() => { setManagingId(pass.id); setTypeId(pass.pass_type_id || ""); setAction("type"); setReason(""); setConfirmed(false); }}>Manage pass for {pass.attendee_name}</button>}</td></tr>)}
      </tbody></table></div>}
      </>}
    </section></div>
    <section className="pass-print-sheet" aria-label="Selected badge sheet">{printable.map((pass) => <article className="pass-print-badge" key={pass.id}>
      <h2>{pass.conference.name}</h2><h3>{pass.attendee_name}</h3><p>{pass.type_label} / {pass.category}</p>
      <QRCodeSVG value={pass.qr_token} size={150} level="M" marginSize={2} />
      <p>{pass.registration_number} / QR version {pass.qr_version}</p><p>{new Date(pass.conference.starts_at).toLocaleString(undefined, { timeZone: pass.conference.timezone })}<br />{pass.conference.venue}</p>
    </article>)}</section>
  </main>;
}
