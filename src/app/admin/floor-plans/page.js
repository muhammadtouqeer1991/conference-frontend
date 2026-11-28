"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import ExhibitionFloorMap from "@/components/ExhibitionFloorMap";
import ExhibitorOperations from "@/components/ExhibitorOperations";
import { api } from "@/services/api";
import { eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { allocationTiers, boothPayload, floorPayload } from "@/services/exhibition-input";

const emptyFloor = { name: "", location: "", width_cm: "2000", height_cm: "1200", is_published: false };
const emptyBooth = { number: "", exhibition_stall_id: "", x_cm: "0", y_cm: "0", width_cm: "300", height_cm: "300", location_priority: "1", minimum_tier: "exhibitor", is_active: true };

export default function FloorPlansPage() {
  const scope = useAdminEventScope();
  return <FloorPlansWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function FloorPlansWorkspace({ scope }) {
  const [data, setData] = useState(null);
  const [floorId, setFloorId] = useState("");
  const [floorForm, setFloorForm] = useState(emptyFloor);
  const [editingFloor, setEditingFloor] = useState("");
  const [boothForm, setBoothForm] = useState(emptyBooth);
  const [editingBooth, setEditingBooth] = useState("");
  const [selectedBooth, setSelectedBooth] = useState("");
  const [requestId, setRequestId] = useState("");
  const [decision, setDecision] = useState("approved");
  const [reason, setReason] = useState("");
  const [exception, setException] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [setupStatus, setSetupStatus] = useState("pending");
  const [setupReference, setSetupReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const canManage = scope.can("stalls.manage");
  const base = scope.eventId ? eventPath(scope.teamId, scope.eventId) : "";
  const plan = data?.plans.find((row) => row.id === floorId);
  const booth = plan?.booths.find((row) => row.id === selectedBooth);
  const request = data?.requests.find((row) => row.id === requestId);
  useEffect(() => {
    if (!base || !canManage) return;
    let active = true;
    api.get(`${base}/floor-plans`).then((response) => {
      if (!active) return;
      setData(response.data.data);
      setFloorId((current) => response.data.data.plans.some((row) => row.id === current) ? current : response.data.data.plans[0]?.id || "");
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, canManage, revision]);
  async function act(work, message) {
    setBusy(true); setError(""); setNotice("");
    try { await work(); setRevision((current) => current + 1); setNotice(message); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  function saveFloor(e) {
    e.preventDefault(); let payload;
    try { payload = floorPayload(floorForm); } catch (failure) { setError(failure.message); return; }
    act(async () => { if (editingFloor) await api.put(`${base}/floor-plans/${editingFloor}`, payload); else await api.post(`${base}/floor-plans`, payload);
      setEditingFloor(""); setFloorForm(emptyFloor); }, "Floor saved. Only published floors appear to attendees and exhibitors.");
  }
  function saveBooth(e) {
    e.preventDefault(); let payload;
    try { payload = boothPayload(boothForm, plan, editingBooth); } catch (failure) { setError(failure.message); return; }
    act(async () => { const path = `${base}/floor-plans/${floorId}/booths`; if (editingBooth) await api.put(`${path}/${editingBooth}`, payload); else await api.post(path, payload);
      setEditingBooth(""); setBoothForm(emptyBooth); }, "Physical booth saved. Existing stall booking fees and approval workflows are unchanged.");
  }
  function editBooth(row) {
    setSelectedBooth(row.id); setEditingBooth(row.id);
    setBoothForm(Object.fromEntries(Object.keys(emptyBooth).map((key) => [key, typeof row[key] === "number" ? String(row[key]) : row[key]])));
  }
  function selectRequest(id) {
    setRequestId(id); setReason(""); setException(""); setConfirmed(false); setSetupReference("");
    setSetupStatus(data.requests.find((row) => row.id === id)?.setup_status || "pending");
  }
  function decide(e) {
    e.preventDefault();
    act(async () => { await api.post(`${base}/booth-requests/${requestId}/decision`, { decision, reason: reason.trim(), confirmed, priority_exception_reason: exception.trim() || null }); setConfirmed(false); },
      "Booth decision saved. Allocation creates no charge, payment or entry pass.");
  }
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-exhibition">My exhibition allocation</Link></header><section className="workspace-content container">
    <h1>Exhibition floor maps & allocation</h1><p className="text-secondary">Map unique physical booths against existing stall booking options. Approved exhibitors request a booth before the event; requests do not hold space. Organizer approval allocates exclusively, using Premium → Platinum → Gold → Silver → Exhibitor, then request time. Explicit exceptions require an audited reason.</p>
    <AdminEventScope scope={scope} disabled={busy} />{error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!scope.loading && !canManage && <p role="alert">Event-team membership, View conferences and Manage stalls are required.</p>}
    {base && canManage && (!data ? !error && <p role="status">Loading exhibition workspace...</p> : <>
      <div className="d-flex flex-wrap gap-3 mb-4"><label>Floor plan<select className="form-select mt-1" value={floorId} disabled={busy} onChange={(e) => { setFloorId(e.target.value); setSelectedBooth(""); setEditingBooth(""); setBoothForm(emptyBooth); }}>{!data.plans.length && <option value="">No floor plans yet</option>}{data.plans.map((row) => <option value={row.id} key={row.id}>{row.name}{row.is_published ? " (published)" : " (draft)"}</option>)}</select></label>
        <button className="btn btn-outline-secondary" disabled={busy} onClick={() => { setError(""); setRevision((current) => current + 1); }}>Refresh map & queue</button></div>
      {plan && <section className="account-panel d-block mb-4"><ExhibitionFloorMap plan={plan} selected={selectedBooth} onSelect={(row) => setSelectedBooth(row.id)} />
        <button className="btn btn-outline-secondary mt-2" disabled={busy} onClick={() => { setEditingFloor(plan.id); setFloorForm({ name: plan.name, location: plan.location, width_cm: String(plan.width_cm), height_cm: String(plan.height_cm), is_published: plan.is_published }); }}>Edit floor / publication</button>
        {booth && <div className="mt-3"><h3 className="h5">Selected booth {booth.number}</h3><p>{booth.availability} · {booth.width_cm / 100} × {booth.height_cm / 100} m · Minimum {allocationTiers[booth.minimum_tier]} · Location priority {booth.location_priority}</p><button className="btn btn-outline-primary" disabled={busy} onClick={() => editBooth(booth)}>Edit selected booth</button></div>}
        <div className="d-flex flex-wrap gap-2 mt-3">{plan.booths.map((row) => <button key={row.id} className="btn btn-outline-secondary btn-sm" disabled={busy} onClick={() => setSelectedBooth(row.id)}>{row.number}: {row.availability}</button>)}</div>
      </section>}
      <div className="row g-4"><div className="col-lg-6"><form className="account-panel d-block" onSubmit={saveFloor}><h2 className="h4">{editingFloor ? "Edit floor" : "Create floor plan"}</h2><fieldset disabled={busy}><legend className="visually-hidden">Floor details</legend>
        {["name", "location"].map((key) => <label key={key} className="d-block mb-3">Floor {key}<input className="form-control mt-1" required maxLength={key === "name" ? 150 : 200} value={floorForm[key]} onChange={(e) => setFloorForm({ ...floorForm, [key]: e.target.value })} /></label>)}
        {["width_cm", "height_cm"].map((key) => <label key={key} className="d-block mb-3">Floor {key === "width_cm" ? "width" : "height"} (cm)<input type="number" className="form-control mt-1" min={100} max={100000} step={1} required value={floorForm[key]} onChange={(e) => setFloorForm({ ...floorForm, [key]: e.target.value })} /></label>)}
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={floorForm.is_published} onChange={(e) => setFloorForm({ ...floorForm, is_published: e.target.checked })} />Publish floor map (booth availability only; no private company/contact details)</label>
        <button className="btn btn-primary">Save floor</button>{editingFloor && <button type="button" className="btn btn-link" onClick={() => { setEditingFloor(""); setFloorForm(emptyFloor); }}>Cancel floor edit</button>}
      </fieldset></form></div>
      {plan && <div className="col-lg-6"><form className="account-panel d-block" onSubmit={saveBooth}><h2 className="h4">{editingBooth ? "Edit physical booth" : "Add physical booth"}</h2><p className="small">Whole centimetres, top-left coordinates. Booths must fit and cannot overlap, including inactive booths. Once requested, geometry/identity/tier are locked; availability can still change.</p><fieldset disabled={busy}><legend className="visually-hidden">Physical booth details</legend>
        <label className="d-block mb-3">Booth number<input className="form-control mt-1" required maxLength={50} value={boothForm.number} onChange={(e) => setBoothForm({ ...boothForm, number: e.target.value })} /></label>
        <label className="d-block mb-3">Stall booking option<select className="form-select mt-1" required value={boothForm.exhibition_stall_id} onChange={(e) => setBoothForm({ ...boothForm, exhibition_stall_id: e.target.value })}><option value="">Choose existing stall option</option>{data.stall_options.map((row) => <option key={row.id} value={row.id}>{row.name}{row.is_active ? "" : " (inactive)"}</option>)}</select></label>
        {[["x_cm", "X position"], ["y_cm", "Y position"], ["width_cm", "Booth width"], ["height_cm", "Booth depth"], ["location_priority", "Location priority"]].map(([key, title]) => <label key={key} className="d-block mb-3">{title}{key !== "location_priority" ? " (cm)" : " (1 is highest)"}<input className="form-control mt-1" type="number" step={1} required min={key === "location_priority" ? 1 : key === "x_cm" || key === "y_cm" ? 0 : 50} value={boothForm[key]} onChange={(e) => setBoothForm({ ...boothForm, [key]: e.target.value })} /></label>)}
        <label className="d-block mb-3">Minimum eligible tier<select className="form-select mt-1" value={boothForm.minimum_tier} onChange={(e) => setBoothForm({ ...boothForm, minimum_tier: e.target.value })}>{Object.entries(allocationTiers).map(([key, title]) => <option key={key} value={key}>{title} or higher</option>)}</select></label>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={boothForm.is_active} onChange={(e) => setBoothForm({ ...boothForm, is_active: e.target.checked })} />Available for new allocation requests</label>
        <button className="btn btn-primary">Save booth</button>{editingBooth && <button type="button" className="btn btn-link" onClick={() => { setEditingBooth(""); setBoothForm(emptyBooth); }}>Cancel booth edit</button>}
      </fieldset></form></div>}</div>
      <section className="account-panel d-block mt-4"><h2 className="h4">Allocation queue & setup</h2><p className="small">Queue order applies to competing requests for the same booth. Tier is saved from an approved sponsor booking for the same account/company; unconfigured tiers default to Exhibitor. Pending requests hold no space. Setup is an organizer-recorded operational status, not payment or physical inspection proof.</p>
        <label className="d-block mb-3">Allocation request<select className="form-select mt-1" value={requestId} disabled={busy} onChange={(e) => selectRequest(e.target.value)}><option value="">Select a request</option>{data.requests.map((row) => <option key={row.id} value={row.id}>{row.booth.number} · {row.company_snapshot} · {allocationTiers[row.tier_snapshot]} · {row.status}</option>)}</select></label>
        {request && <><p>{request.company_snapshot} / Booth {request.booth.number} / {allocationTiers[request.tier_snapshot]} / {request.status} / Requested {new Date(request.submitted_at).toLocaleString()}</p>
          {request.priority_exception_reason && <p>Priority exception: {request.priority_exception_reason}</p>}{request.release_reason && <p>Release reason: {request.release_reason}</p>}
          {request.status === "submitted" && <form onSubmit={decide}><fieldset disabled={busy}><legend className="h5">Decide request</legend>
            <label className="d-block mb-3">Allocation decision<select className="form-select mt-1" value={decision} onChange={(e) => { setDecision(e.target.value); setConfirmed(false); }}><option value="approved">Approve exclusive allocation</option><option value="rejected">Reject request</option></select></label>
            <label className="d-block mb-3">Decision reason<input className="form-control mt-1" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            {decision === "approved" && <label className="d-block mb-3">Priority exception reason (only if intentionally bypassing queue)<input className="form-control mt-1" maxLength={500} value={exception} onChange={(e) => setException(e.target.value)} /></label>}
            <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I confirm this decision; no payment or entry rights are created.</label><button className="btn btn-primary">Save allocation decision</button>
          </fieldset></form>}
          {request.status === "approved" && <div className="row g-3"><div className="col-md-6"><form onSubmit={(e) => { e.preventDefault(); act(() => api.post(`${base}/booth-requests/${requestId}/setup`, { setup_status: setupStatus, reference: setupReference.trim() }), "Setup status recorded."); }}><fieldset disabled={busy}><legend className="h5">Setup status</legend>
            <p>Current: {request.setup_status} / {request.setup_reference || "No reference yet"}</p><label className="d-block mb-3">New setup status<select className="form-select mt-1" value={setupStatus} onChange={(e) => setSetupStatus(e.target.value)}>{["pending", "in_progress", "ready", "closed"].map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select></label>
            <label className="d-block mb-3">Setup reference<input className="form-control mt-1" required maxLength={200} value={setupReference} onChange={(e) => setSetupReference(e.target.value)} /></label><button className="btn btn-outline-primary">Record setup status</button>
          </fieldset></form></div><div className="col-md-6"><form onSubmit={(e) => { e.preventDefault(); act(async () => { await api.post(`${base}/booth-requests/${requestId}/release`, { reason: reason.trim(), confirmed }); setConfirmed(false); }, "Allocation released. Underlying booking and fee remain unchanged."); }}><fieldset disabled={busy}><legend className="h5">Release allocation</legend>
            <label className="d-block mb-3">Release reason<input className="form-control mt-1" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label><label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />Physical space can be reassigned; this is not a refund.</label><button className="btn btn-outline-danger">Release physical booth</button>
          </fieldset></form></div></div>}
        </>}
        <div className="table-responsive mt-4"><table className="table"><thead><tr><th>Booth</th><th>Company</th><th>Priority / request time</th><th>Status / setup</th></tr></thead><tbody>{data.requests.map((row) => <tr key={row.id}><td>{row.booth.number}</td><td>{row.company_snapshot}</td><td>{row.priority_rank}. {allocationTiers[row.tier_snapshot]}<br />{new Date(row.submitted_at).toLocaleString()}</td><td>{row.status} / {row.setup_status}</td></tr>)}</tbody></table></div>
      </section>
      <ExhibitorOperations base={base} />
    </>)}
  </section></main>;
}
