"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { eventPath, getAllRecords } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { localMealTime, mealPayload, mealTime, mealTypes } from "@/services/catering-input";

const emptyMeal = { name: "", meal_type: "lunch", location: "", starts_at: "", ends_at: "", category_ids: [], sponsor_booking_id: "", is_active: true };

export default function CateringPage() {
  const scope = useAdminEventScope();
  return <CateringWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function CateringWorkspace({ scope }) {
  const [meals, setMeals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sponsors, setSponsors] = useState([]);
  const [customType, setCustomType] = useState("");
  const [form, setForm] = useState(emptyMeal);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState("");
  const [token, setToken] = useState("");
  const [history, setHistory] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const input = useRef(null);
  const canView = scope.can("catering.view");
  const canManage = scope.can("catering.manage");
  const canRedeem = scope.can("catering.redeem");
  const canReport = scope.can("reports.view");
  const event = scope.events.find((item) => item.id === scope.eventId);
  const base = scope.eventId ? eventPath(scope.teamId, scope.eventId) : "";
  useEffect(() => {
    if (!base || !canView) return;
    let active = true;
    Promise.all([api.get(`${base}/meals`), canManage ? getAllRecords(`${base}/delegate-categories`) : Promise.resolve([]),
      canManage ? getAllRecords(`${base}/meal-sponsors`) : Promise.resolve([])])
      .then(([response, rows, sponsorRows]) => {
        if (!active) return;
        setMeals(response.data.data); setCategories(rows); setSponsors(sponsorRows); setLoaded(true);
        setSelected((current) => response.data.data.some((meal) => meal.id === current) ? current : response.data.data[0]?.id || "");
      }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, canView, canManage, revision]);
  useEffect(() => {
    if (!base || !selected || !canReport) return;
    let active = true;
    getAllRecords(`${base}/meals/${encodeURIComponent(selected)}/history`)
      .then((rows) => { if (active) setHistory({ selected, revision, rows }); })
      .catch((failure) => { if (active) setHistory({ selected, revision, error: getApiError(failure) }); });
    return () => { active = false; };
  }, [base, selected, canReport, revision]);
  function edit(meal) {
    setEditing(meal); setError(""); setNotice("");
    setForm({ name: meal.name, meal_type: meal.meal_type, location: meal.location, is_active: meal.is_active,
      starts_at: localMealTime(meal.starts_at), ends_at: localMealTime(meal.ends_at), category_ids: meal.categories.map((category) => category.id),
      sponsor_booking_id: meal.sponsor_booking_id || "" });
    setCustomType("");
  }
  async function save(e) {
    e.preventDefault(); setError(""); setNotice("");
    let payload;
    try { payload = mealPayload(form, event); } catch (failure) { setError(failure.message); return; }
    setBusy(true);
    try {
      if (editing) await api.put(`${base}/meals/${encodeURIComponent(editing.id)}`, payload);
      else await api.post(`${base}/meals`, payload);
      setEditing(null); setForm(emptyMeal); setCustomType(""); setRevision((current) => current + 1);
      setNotice("Meal saved. Eligible approved/payment-cleared attendees receive a separate QR for this meal.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  async function redeem(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await api.post(`${base}/meals/${encodeURIComponent(selected)}/redeem`, { token: token.trim() });
      const snapshot = response.data.data.display_snapshot;
      setNotice(`QR valid - ${snapshot.meal_name} redeemed for ${snapshot.attendee_name}. Do not serve this meal again to this attendee.`);
      setToken(""); setRevision((current) => current + 1);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setToken(""); setBusy(false); input.current?.focus(); }
  }
  const meal = meals.find((item) => item.id === selected);
  const currentHistory = history?.selected === selected && history.revision === revision ? history : null;
  const locked = Boolean(editing?.redemptions_count);
  const categoryChoices = [...categories, ...(editing?.categories || []).filter((category) => !categories.some((item) => item.id === category.id))];
  const sponsorChoices = [...sponsors, ...(editing?.sponsor_booking_id && !sponsors.some((item) => item.id === editing.sponsor_booking_id)
    ? [{ id: editing.sponsor_booking_id, company_name: `${editing.sponsor_name} (saved attribution; no longer selectable for new meals)` }] : [])];
  const companyMealTypes = Object.entries(mealTypes).concat(
    meals.filter((meal) => !mealTypes[meal.meal_type]).map((meal) => [meal.meal_type, meal.meal_type.replaceAll("_", " ").replace(/(^|\s)\S/g, (letter) => letter.toUpperCase())]),
  ).filter((item, index, all) => all.findIndex(([value]) => value === item[0]) === index);
  function chooseMealType(value) {
    setCustomType("");
    setForm({ ...form, meal_type: value, sponsor_booking_id: value === "sponsored_meal" ? form.sponsor_booking_id : "" });
  }
  function addCustomType() {
    const value = customType.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
    if (!value) { setError("Enter a custom meal type name."); return; }
    chooseMealType(value);
  }
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-meals">My meal entitlements</Link></header><section className="workspace-content container">
    <span className="eyebrow">CATERING OPERATIONS</span><h1>Meals & QR redemption</h1>
    <p className="text-secondary">Configure day-wise breakfast, tea, lunch and dinner windows. Every eligible attendee receives a separate meal-specific QR in My meals. Payment clearance, gate check-in and the serving window are required. Scanning a QR for a different selected meal is rejected. No automatic registration or fee waiver.</p>
    <AdminEventScope scope={scope} disabled={busy} />
    {event && <p className="small">Event: {mealTime(event.starts_at, event.timezone)} to {mealTime(event.ends_at, event.timezone)} ({event.timezone}). Form times use your browser&apos;s local timezone.</p>}
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!scope.loading && scope.teamId && !canView && <p role="alert">Ask your Super Admin for View catering permission, plus Manage catering or Redeem meals as needed. Attendee meal history does not grant counter access.</p>}
    {base && canView && <>{!loaded && !error ? <p role="status">Loading meals...</p> : loaded && <>
      <div className="row g-4"><div className="col-lg-5">
        {canManage && <form className="account-panel d-block" onSubmit={save}><h2 className="h4">{editing ? "Edit meal" : "Create a day-wise meal"}</h2>
          {locked && <p className="alert alert-info">This meal has been used. Only open/closed status may change; serving details, eligibility rules and sponsor attribution are locked.</p>}
          <fieldset disabled={busy || locked}><legend className="visually-hidden">Serving details</legend>
            <label className="d-block mb-3">Meal name<input className="form-control mt-1" required maxLength={150} value={form.name} placeholder="Day 1 Lunch" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="d-block mb-3">Meal type<select className="form-select mt-1" value={form.meal_type} onChange={(e) => chooseMealType(e.target.value)}>{companyMealTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}{!companyMealTypes.some(([value]) => value === form.meal_type) && <option value={form.meal_type}>{form.meal_type.replaceAll("_", " ")}</option>}</select></label>
            <div className="custom-meal-type mb-3"><label className="d-block">Create another meal type<input className="form-control mt-1" maxLength={30} placeholder="Breakfast, coffee break, networking dinner" value={customType} onChange={(e) => setCustomType(e.target.value)} /></label><button className="btn btn-outline-secondary mt-2" type="button" disabled={!customType.trim()} onClick={addCustomType}>Use custom meal type</button><p className="small text-secondary mt-2 mb-0">Custom types use the same categories, payment, pass, gate and one-time redemption rules. They are not faculty-only or sponsor-attributed unless an existing special type is selected.</p></div>
            {form.meal_type === "sponsored_meal" && <div className="mb-3"><label className="d-block">Approved meal sponsor<select className="form-select mt-1" required value={form.sponsor_booking_id} onChange={(e) => setForm({ ...form, sponsor_booking_id: e.target.value })}><option value="">Choose an approved event sponsor</option>{sponsorChoices.map((sponsor) => <option key={sponsor.id} value={sponsor.id}>{sponsor.company_name}</option>)}</select></label><p className="small mt-1">Attribution only; no payment record, fee waiver or sponsor access to attendee data.</p></div>}
            <label className="d-block mb-3">Serving location<input className="form-control mt-1" required maxLength={200} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
            <label className="d-block mb-3">Serving opens<input className="form-control mt-1" type="datetime-local" step="1" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
            <label className="d-block mb-3">Serving closes<input className="form-control mt-1" type="datetime-local" step="1" required value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
            {form.meal_type === "faculty_dinner" ? <p className="small">Current approved speakers and accepted chairs/moderators on active non-cancelled sessions, across delegate categories. Their normal approved/payment-cleared attendee registration, active pass and gate entry are still required.</p> : <fieldset className="mb-3"><legend className="h6">Eligible delegate categories</legend>{!categoryChoices.length ? <p>Add delegate categories in Manage events first.</p> : categoryChoices.map((category) => <label className="d-flex gap-2 mb-2" key={category.id}><input type="checkbox" checked={form.category_ids.includes(category.id)} onChange={(e) => setForm({ ...form, category_ids: e.target.checked ? [...form.category_ids, category.id] : form.category_ids.filter((id) => id !== category.id) })} />{category.name}</label>)}</fieldset>}
          </fieldset>
          <label className="d-flex gap-2 mb-3"><input type="checkbox" disabled={busy} checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Open for redemption</label>
          <button className="btn btn-primary" disabled={busy || (form.meal_type !== "faculty_dinner" && !categoryChoices.length)}>Save meal</button>{editing && <button type="button" className="btn btn-outline-secondary ms-2" disabled={busy} onClick={() => { setEditing(null); setForm(emptyMeal); setCustomType(""); }}>Cancel edit</button>}
        </form>}
      </div><div className={canManage ? "col-lg-7" : "col-12"}>
        <section className="account-panel d-block"><h2 className="h4">Day-wise meal schedule & consumption</h2><p className="small">Eligible counts reflect current approved/payment-cleared registrations with active passes. Redeemed counts are permanent consumption records, not payment or predicted food orders.</p>
          {!meals.length ? <p>No meals configured yet.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Meal / window</th><th>Eligibility</th><th>Eligible now</th><th>Redeemed</th><th>Status</th>{canManage && <th>Manage</th>}</tr></thead><tbody>{meals.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><br />{mealTypes[item.meal_type] || item.meal_type.replaceAll("_", " ")} / {item.location}{item.sponsor_name && <><br />Sponsor: {item.sponsor_name}</>}<br /><span className="small">{mealTime(item.starts_at, event.timezone)} – {mealTime(item.ends_at, event.timezone)}</span></td><td>{item.meal_type === "faculty_dinner" ? "Current approved speakers / accepted faculty duties, with cleared attendee pass" : item.categories.map((category) => category.name).join(", ")}</td><td>{item.eligible_attendees}</td><td>{item.redemptions_count}</td><td>{item.is_active ? "Open" : "Closed"}</td>{canManage && <td><button className="btn btn-outline-secondary btn-sm" disabled={busy} onClick={() => edit(item)}>Edit {item.name}</button></td>}</tr>)}</tbody></table></div>}
        </section>
        {!!meals.length && <section className="account-panel d-block mt-4"><h2 className="h4">Catering counter</h2>
          <label className="d-block mb-3">Meal to serve<select className="form-select mt-1" disabled={busy} value={selected} onChange={(e) => { setSelected(e.target.value); setToken(""); setNotice(""); setError(""); }}>{meals.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.is_active ? "open" : "closed"})</option>)}</select></label>
          {meal && <p><strong>{meal.name}</strong> / {meal.location}. One redemption per attendee. Server validates eligibility and time on every scan.</p>}
          {canRedeem ? <form onSubmit={redeem}><label className="d-block">Meal-specific attendee QR code<input ref={input} className="form-control mt-1" autoComplete="off" required maxLength={2048} disabled={busy || !meal?.is_active} value={token} onChange={(e) => setToken(e.target.value)} /></label><button className="btn btn-primary mt-3" disabled={busy || !meal?.is_active}>Redeem selected meal</button></form> : <p className="small">Redeem meals permission is required to scan.</p>}
          {canReport && <div className="mt-4"><h3 className="h5">Redemption history</h3>{!currentHistory ? <p role="status">Loading redemption history...</p> : currentHistory.error ? <p role="alert" className="alert alert-danger">{currentHistory.error}</p> : !currentHistory.rows.length ? <p>No meals redeemed for this serving yet.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Attendee</th><th>Registration</th><th>Redeemed</th></tr></thead><tbody>{currentHistory.rows.map((row) => <tr key={row.id}><td>{row.display_snapshot.attendee_name}</td><td>{row.display_snapshot.registration_number}</td><td>{mealTime(row.redeemed_at, row.display_snapshot.timezone)}</td></tr>)}</tbody></table></div>}</div>}
        </section>}
      </div></div>
    </>}</>}
  </section></main>;
}
