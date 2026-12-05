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
  const [activeTab, setActiveTab] = useState("schedule");
  const [mealSearch, setMealSearch] = useState("");
  const [mealStatus, setMealStatus] = useState("all");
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
  const openMeals = meals.filter((item) => item.is_active).length;
  const eligibleNow = meals.reduce((total, item) => total + Number(item.eligible_attendees || 0), 0);
  const redeemedNow = meals.reduce((total, item) => total + Number(item.redemptions_count || 0), 0);
  const mealTerm = mealSearch.trim().toLowerCase();
  const visibleMeals = meals.filter((item) => {
    const statusMatches = mealStatus === "all" || (mealStatus === "open" ? item.is_active : !item.is_active);
    return statusMatches && (!mealTerm || [item.name, item.location, mealTypes[item.meal_type] || item.meal_type]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(mealTerm)));
  });
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/my-meals">My meal entitlements</Link></header><section className="workspace-content container">
    <header className="catering-page-heading"><div><span className="eyebrow">Catering operations</span><h1>Meals & QR redemption</h1><p>Configure serving windows and validate meal entitlements at the counter.</p></div>{event && <Link className="btn btn-outline-primary" href="/admin/attendance">Open gate check-in</Link>}</header>
    <AdminEventScope scope={scope} disabled={busy} />
    {event && <p className="small">Event: {mealTime(event.starts_at, event.timezone)} to {mealTime(event.ends_at, event.timezone)} ({event.timezone}). Form times use your browser&apos;s local timezone.</p>}
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!scope.loading && scope.teamId && !canView && <p role="alert">Ask your Super Admin for View catering permission, plus Manage catering or Redeem meals as needed. Attendee meal history does not grant counter access.</p>}
    {base && canView && <>{!loaded && !error ? <p role="status">Loading meals...</p> : loaded && <>
      <div className="catering-summary">
        <article><span>01</span><div><small>Open meal windows</small><strong>{openMeals}</strong></div></article>
        <article><span>02</span><div><small>Currently eligible</small><strong>{eligibleNow}</strong></div></article>
        <article><span>03</span><div><small>Meals redeemed</small><strong>{redeemedNow}</strong></div></article>
        <article><span>04</span><div><small>Total meals configured</small><strong>{meals.length}</strong></div></article>
      </div>
      <nav className="catering-tabs" aria-label="Catering sections">
        <button type="button" className={activeTab === "schedule" ? "active" : ""} aria-current={activeTab === "schedule" ? "page" : undefined} onClick={() => setActiveTab("schedule")}><span>1</span>Meal setup</button>
        <button type="button" className={activeTab === "counter" ? "active" : ""} aria-current={activeTab === "counter" ? "page" : undefined} onClick={() => setActiveTab("counter")}><span>2</span>Serving counter</button>
        <button type="button" className={activeTab === "history" ? "active" : ""} aria-current={activeTab === "history" ? "page" : undefined} onClick={() => setActiveTab("history")}><span>3</span>Redemption history</button>
      </nav>
      {activeTab === "schedule" && <div className="catering-schedule-layout">
        {canManage && <form className="account-panel d-block catering-form" onSubmit={save}>
          <div className="catering-section-heading"><div><span className="eyebrow">{editing ? "Edit meal" : "Add meal"}</span><h2>{editing ? "Update serving window" : "Create a meal"}</h2></div>{editing && <span className="role-tag">Editing</span>}</div>
          {locked && <p className="alert alert-info">This meal has redemptions. Its details are locked; only open/closed status can change.</p>}
          <fieldset disabled={busy || locked}><legend className="visually-hidden">Serving details</legend>
            <label className="d-block mb-3">Meal name<input className="form-control mt-2" required maxLength={150} value={form.name} placeholder="Day 1 Lunch" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="d-block mb-3">Meal type<select className="form-select mt-2" value={form.meal_type} onChange={(e) => chooseMealType(e.target.value)}>{companyMealTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <div className="catering-custom-type"><label className="d-block">Custom meal type<input className="form-control mt-2" maxLength={30} placeholder="Coffee break, networking dinner" value={customType} onChange={(e) => setCustomType(e.target.value)} /></label><button className="btn btn-outline-secondary btn-sm mt-2" type="button" disabled={!customType.trim()} onClick={addCustomType}>Use custom type</button></div>
            {form.meal_type === "sponsored_meal" && <label className="d-block mb-3">Approved meal sponsor<select className="form-select mt-2" required value={form.sponsor_booking_id} onChange={(e) => setForm({ ...form, sponsor_booking_id: e.target.value })}><option value="">Choose an approved event sponsor</option>{sponsorChoices.map((sponsor) => <option key={sponsor.id} value={sponsor.id}>{sponsor.company_name}</option>)}</select></label>}
            <label className="d-block mb-3">Serving location<input className="form-control mt-2" required maxLength={200} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Main dining hall" /></label>
            <label className="d-block mb-3">Serving opens<input className="form-control mt-2" type="datetime-local" step="1" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
            <label className="d-block mb-3">Serving closes<input className="form-control mt-2" type="datetime-local" step="1" required value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
            {form.meal_type === "faculty_dinner" ? <p className="catering-rule-note">Faculty dinner eligibility also requires an active pass, gate check-in and approved/payment-cleared attendee registration.</p> : <fieldset className="catering-category-list"><legend>Eligible delegate categories</legend>{!categoryChoices.length ? <p>No delegate categories configured.</p> : categoryChoices.map((category) => <label key={category.id}><input type="checkbox" checked={form.category_ids.includes(category.id)} onChange={(e) => setForm({ ...form, category_ids: e.target.checked ? [...form.category_ids, category.id] : form.category_ids.filter((id) => id !== category.id) })} /><span>{category.name}</span></label>)}</fieldset>}
          </fieldset>
          <label className="d-flex gap-2 mb-3"><input type="checkbox" disabled={busy} checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /><span>Open for redemption</span></label>
          <div className="d-flex flex-wrap gap-2"><button className="btn btn-primary" disabled={busy || (form.meal_type !== "faculty_dinner" && !categoryChoices.length)}>Save meal</button>{editing && <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => { setEditing(null); setForm(emptyMeal); setCustomType(""); }}>Cancel</button>}</div>
        </form>}
        <section className="catering-schedule-panel">
          <div className="catering-section-heading"><div><span className="eyebrow">Day-wise plan</span><h2>Meal schedule</h2></div><span className="role-tag">{visibleMeals.length} shown</span></div>
          <div className="catering-filter-bar"><label>Search meals<input className="form-control mt-1" value={mealSearch} onChange={(e) => setMealSearch(e.target.value)} placeholder="Name, type or location" /></label><label>Status<select className="form-select mt-1" value={mealStatus} onChange={(e) => setMealStatus(e.target.value)}><option value="all">All statuses</option><option value="open">Open</option><option value="closed">Closed</option></select></label></div>
          {!meals.length ? <div className="account-panel d-block catering-empty"><h3>No meals configured</h3><p>Create the first serving window for the event.</p></div> : !visibleMeals.length ? <div className="account-panel d-block catering-empty"><h3>No matching meals</h3><p>Change the search or status filter.</p></div> : <div className="catering-meal-list">{visibleMeals.map((item) => <article className="account-panel d-block catering-meal-card" key={item.id}><div className="catering-meal-heading"><div><span className={`role-tag ${item.is_active ? "status-published" : "status-cancelled"}`}>{item.is_active ? "Open" : "Closed"}</span><h3>{item.name}</h3><p>{mealTypes[item.meal_type] || item.meal_type.replaceAll("_", " ")} · {item.location}</p></div><div className="catering-meal-counts"><span><small>Eligible</small><strong>{item.eligible_attendees}</strong></span><span><small>Redeemed</small><strong>{item.redemptions_count}</strong></span></div></div><p className="catering-meal-time">{mealTime(item.starts_at, event?.timezone)} – {mealTime(item.ends_at, event?.timezone)}</p><p className="catering-meal-eligibility">{item.meal_type === "faculty_dinner" ? "Faculty/speaker eligibility" : item.categories.map((category) => category.name).join(", ") || "No categories"}</p>{item.sponsor_name && <p className="small">Sponsor attribution: {item.sponsor_name}</p>}{canManage && <button className="btn btn-sm btn-outline-primary" type="button" disabled={busy} onClick={() => edit(item)}>Edit meal</button>}</article>)}</div>}
        </section>
      </div>}
      {activeTab === "counter" && <section className="catering-counter-layout">
        <div className="account-panel d-block catering-counter-card"><div className="catering-section-heading"><div><span className="eyebrow">Live redemption</span><h2>Serving counter</h2></div></div>
          {!meals.length ? <p>No meals configured yet.</p> : <><label className="d-block mb-3">Meal to serve<select className="form-select mt-2" disabled={busy} value={selected} onChange={(e) => { setSelected(e.target.value); setToken(""); setNotice(""); setError(""); }}>{meals.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.is_active ? "open" : "closed"})</option>)}</select></label>{meal && <div className="catering-selected-meal"><strong>{meal.name}</strong><p>{meal.location} · {mealTime(meal.starts_at, event?.timezone)} to {mealTime(meal.ends_at, event?.timezone)}</p></div>}
          {canRedeem ? <form onSubmit={redeem}><label className="d-block">Meal-specific attendee QR code or pass token<input ref={input} className="form-control mt-2 catering-token-input" autoComplete="off" required maxLength={2048} disabled={busy || !meal?.is_active} value={token} onChange={(e) => setToken(e.target.value)} placeholder="Scan or enter the attendee meal code" /></label><button className="btn btn-primary mt-3" disabled={busy || !meal?.is_active}>Redeem selected meal</button></form> : <p className="alert alert-warning mt-3">Redeem meals permission is required to scan this counter.</p>}</>}
        </div>
        <aside className="account-panel d-block catering-counter-guide"><span className="eyebrow">Counter checks</span><ol><li><strong>Choose the exact meal</strong><p>The QR only works for that serving window.</p></li><li><strong>Validation is automatic</strong><p>Approval, active pass, gate entry, category and time are checked.</p></li><li><strong>Redeem once</strong><p>Repeated scanning for the same meal is rejected.</p></li></ol></aside>
      </section>}
      {activeTab === "history" && <section className="catering-history-section">
        <div className="catering-section-heading"><div><span className="eyebrow">Consumption records</span><h2>Redemption history</h2></div></div>
        {!meals.length ? <div className="account-panel d-block catering-empty"><h3>No meals configured</h3><p>Redemption history will appear after a meal is created and used.</p></div> : <><label className="d-block catering-history-select">Meal<select className="form-select mt-2" value={selected} onChange={(e) => setSelected(e.target.value)}>{meals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {canReport ? <div className="account-panel d-block mt-3">{!currentHistory ? <p role="status">Loading redemption history...</p> : currentHistory.error ? <p role="alert" className="alert alert-danger">{currentHistory.error}</p> : !currentHistory.rows.length ? <p>No meals redeemed for this serving yet.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>Attendee</th><th>Registration</th><th>Redeemed at</th></tr></thead><tbody>{currentHistory.rows.map((row) => <tr key={row.id}><td>{row.display_snapshot.attendee_name}</td><td>{row.display_snapshot.registration_number}</td><td>{mealTime(row.redeemed_at, row.display_snapshot.timezone)}</td></tr>)}</tbody></table></div>}</div> : <p className="alert alert-warning">Reports permission is required to view attendee redemption history.</p>}</>}
      </section>}
    </>}</>}
  </section></main>;
}
