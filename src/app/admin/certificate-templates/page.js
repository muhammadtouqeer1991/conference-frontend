"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import CertificateDetails from "@/components/CertificateDetails";
import { api } from "@/services/api";
import { eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { creditHundredths, formatCredits } from "@/services/certificate-input";

const emptyTemplate = { certificate_type: "participation", name: "", heading: "Certificate of Participation", body: "This certificate recognizes participation in the conference.", issuer: "", signatory_name: "", signatory_title: "", is_active: true };
const emptyCredits = { credits_enabled: false, credit_type: "CME", accrediting_body: "", accreditation_reference: "", accreditation_confirmed: false };

export default function CertificateTemplatesPage() {
  const scope = useAdminEventScope();
  return <Configuration key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function Configuration({ scope }) {
  const [templates, setTemplates] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [sessionRules, setSessionRules] = useState({});
  const [form, setForm] = useState(emptyTemplate);
  const [credits, setCredits] = useState(emptyCredits);
  const [creditsLocked, setCreditsLocked] = useState(false);
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("templates");
  const canManage = scope.can("certificates.manage");
  const base = scope.eventId ? eventPath(scope.teamId, scope.eventId) : "";
  useEffect(() => {
    if (!base || !canManage) return;
    let active = true;
    api.get(`${base}/certificate-configuration`).then(({ data }) => {
      if (!active) return;
      setTemplates(data.data.templates);
      setSessions(data.data.sessions);
      setCreditsLocked(data.data.credits_locked);
      setSessionRules(Object.fromEntries(data.data.sessions.map((session) => [session.id, { credits: formatCredits(session.credit_hundredths), percent: String(session.minimum_attendance_percent) }])));
      const settings = data.data.settings;
      if (settings) setCredits({ ...emptyCredits, ...settings, credit_type: settings.credit_type || "CME", accrediting_body: settings.accrediting_body || "", accreditation_reference: settings.accreditation_reference || "" });
      setLoaded(true);
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, canManage]);
  async function saveTemplate(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const payload = { ...form, name: form.name.trim(), signatory_name: form.signatory_name.trim() || null, signatory_title: form.signatory_title.trim() || null };
      if (id) await api.put(`${base}/certificate-templates/${encodeURIComponent(id)}`, payload);
      else await api.post(`${base}/certificate-templates`, payload);
      const response = await api.get(`${base}/certificate-configuration`);
      setTemplates(response.data.data.templates); setId(""); setForm(emptyTemplate);
      setSessions(response.data.data.sessions); setCreditsLocked(response.data.data.credits_locked);
      setNotice("Template saved. Already issued certificates remain unchanged.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  async function saveCredits(event) {
    event.preventDefault(); setError(""); setNotice("");
    setBusy(true);
    try {
      await api.put(`${base}/certificate-credit-settings`, {
        credits_enabled: credits.credits_enabled, credit_type: credits.credits_enabled ? credits.credit_type : null,
        accrediting_body: credits.accrediting_body.trim() || null,
        accreditation_reference: credits.accreditation_reference.trim() || null,
        ...(credits.credits_enabled ? { accreditation_confirmed: credits.accreditation_confirmed } : {}),
      });
      setCredits((current) => ({ ...current, accreditation_confirmed: false }));
      setNotice("Credit settings saved for future certificates. Existing awards remain unchanged.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  async function saveSession(event, session) {
    event.preventDefault(); setError(""); setNotice("");
    const rule = sessionRules[session.id];
    let points;
    try { points = creditHundredths(rule.credits); }
    catch (failure) { setError(failure.message); return; }
    setBusy(true);
    try {
      await api.put(`${base}/sessions/${encodeURIComponent(session.id)}/credit-settings`, { credit_hundredths: points, minimum_attendance_percent: Number(rule.percent) });
      setNotice(`Credit and attendance rules saved for ${session.title}. Rules lock after first entry.`);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  const activeTemplateCount = templates.filter((template) => template.is_active).length;
  const lockedSessionCount = sessions.filter((session) => session.rules_locked).length;
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={`/admin/certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Issue certificates</Link></header><section className="workspace-content container">
    <header className="certificate-setup-page-heading"><div><span className="eyebrow">Certificate setup</span><h1>Templates, credits & accreditation</h1><p>Create the award design and define how session attendance earns CME / CPD credit.</p></div><Link className="btn btn-outline-primary" href={`/admin/certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Issue certificates</Link></header>
    <AdminEventScope scope={scope} disabled={busy} />
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!scope.loading && scope.teamId && !canManage && <p className="alert alert-danger" role="alert">Manage certificates permission is required for this event team.</p>}
    {base && canManage && <>{!loaded ? <p role="status">Loading certificate configuration...</p> : <>
      <div className="certificate-setup-summary"><article><span>01</span><div><small>Saved templates</small><strong>{templates.length}</strong></div></article><article><span>02</span><div><small>Active templates</small><strong>{activeTemplateCount}</strong></div></article><article><span>03</span><div><small>Conference sessions</small><strong>{sessions.length}</strong></div></article><article><span>04</span><div><small>Rules locked</small><strong>{lockedSessionCount}</strong></div></article></div>
      <nav className="certificate-setup-tabs" aria-label="Certificate setup sections"><button type="button" className={activeTab === "templates" ? "active" : ""} aria-current={activeTab === "templates" ? "page" : undefined} onClick={() => setActiveTab("templates")}><span>1</span>Templates & preview</button><button type="button" className={activeTab === "accreditation" ? "active" : ""} aria-current={activeTab === "accreditation" ? "page" : undefined} onClick={() => setActiveTab("accreditation")}><span>2</span>CME / CPD settings</button><button type="button" className={activeTab === "sessions" ? "active" : ""} aria-current={activeTab === "sessions" ? "page" : undefined} onClick={() => setActiveTab("sessions")}><span>3</span>Session rules</button></nav>
      {activeTab === "templates" && <div className="certificate-template-layout"><form onSubmit={saveTemplate} className="account-panel d-block certificate-template-form"><div className="certificate-setup-section-heading"><div><span className="eyebrow">{id ? "Edit template" : "Create template"}</span><h2>{id ? "Update certificate design" : "New certificate design"}</h2></div>{id && <span className="role-tag">Editing</span>}</div><fieldset disabled={busy}><legend className="visually-hidden">Template details</legend>
        {[["name", "Template name", 120], ["heading", "Certificate heading", 200], ["issuer", "Issuing institution", 200], ["signatory_name", "Signatory name (optional)", 150], ["signatory_title", "Signatory title (optional)", 150]].map(([key, label, max]) => <label key={key} className="d-block mb-3">{label}<input className="form-control mt-2" required={!key.startsWith("signatory")} maxLength={max} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>)}
        <label className="d-block mb-3">Certificate type<select className="form-select mt-2" disabled={Boolean(id)} value={form.certificate_type || "participation"} onChange={(event) => setForm({ ...form, certificate_type: event.target.value })}><option value="participation">Delegate participation</option><option value="speaker">Speaker / presenter</option><option value="faculty">Faculty chair / moderator</option><option value="sponsor">Sponsor</option></select></label>
        <label className="d-block mb-3">Certificate text<textarea className="form-control mt-2" rows={4} required maxLength={2000} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></label>
        <p className="certificate-field-note">Recipient and event name are printed separately. Placeholder text is not executed.</p>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />Available for future certificates</label>
        <div className="d-flex flex-wrap gap-2"><button className="btn btn-primary">Save template</button>{id && <button type="button" className="btn btn-outline-secondary" onClick={() => { setId(""); setForm(emptyTemplate); }}>Cancel edit</button>}</div>
      </fieldset></form>
      <div className="certificate-template-preview-column"><section className="certificate-sheet"><span className="role-tag">Live preview</span><div className="certificate-content"><h2>{form.heading}</h2><p className="certificate-recipient">Sample attendee</p><h3>{scope.events.find((event) => event.id === scope.eventId)?.name}</h3><CertificateDetails snapshot={{ ...form, credits: null }} /><p className="small">Earned session credits appear only on issued certificates.</p></div></section>
      <section className="certificate-template-library"><div className="certificate-setup-section-heading"><div><span className="eyebrow">Template library</span><h2>Saved designs</h2></div><span className="role-tag">{templates.length} total</span></div>{!templates.length ? <p>No custom templates yet. Standard participation certificates remain available.</p> : templates.map((template) => <article key={template.id}><div><strong>{template.name}</strong><p>{template.certificate_type} · {template.is_active ? "Active" : "Inactive"}</p></div><button className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => { setId(template.id); setForm({ ...template, signatory_name: template.signatory_name || "", signatory_title: template.signatory_title || "" }); }}>Edit</button></article>)}</section></div></div>}
      {activeTab === "accreditation" && <section className="certificate-accreditation-layout"><form className="account-panel d-block certificate-accreditation-form" onSubmit={saveCredits}><div className="certificate-setup-section-heading"><div><span className="eyebrow">CME / CPD</span><h2>Accreditation settings</h2></div>{creditsLocked && <span className="role-tag status-pending">Locked</span>}</div><p className="certificate-field-note">Credits are summed from completed sessions; gate entry alone does not award credit. Settings lock after the first session entry.</p>{creditsLocked && <p className="alert alert-info">Accreditation is locked because session attendance has already started.</p>}<fieldset disabled={busy || creditsLocked}><legend className="visually-hidden">Credit settings</legend><label className="d-flex gap-2 mb-3"><input type="checkbox" checked={credits.credits_enabled} onChange={(event) => setCredits({ ...credits, credits_enabled: event.target.checked, accreditation_confirmed: false })} />Include credits on new certificates</label>{credits.credits_enabled && <><label className="d-block mb-3">Credit type<select className="form-select mt-2" value={credits.credit_type} onChange={(event) => setCredits({ ...credits, credit_type: event.target.value })}><option>CME</option><option>CPD</option></select></label><label className="d-block mb-3">Accrediting body<input className="form-control mt-2" required maxLength={200} value={credits.accrediting_body} onChange={(event) => setCredits({ ...credits, accrediting_body: event.target.value })} /></label><label className="d-block mb-3">Accreditation approval reference<input className="form-control mt-2" required maxLength={200} value={credits.accreditation_reference} onChange={(event) => setCredits({ ...credits, accreditation_reference: event.target.value })} /></label><label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={credits.accreditation_confirmed} onChange={(event) => setCredits({ ...credits, accreditation_confirmed: event.target.checked })} />I verified the authority to award these credits.</label></>}<button className="btn btn-primary">Save credit settings</button></fieldset></form><aside className="account-panel d-block certificate-setup-guide"><span className="eyebrow">How credits work</span><ol><li><strong>Set session credits</strong><p>Each session can award fixed points.</p></li><li><strong>Record entry and exit</strong><p>Minimum attendance duration must be met.</p></li><li><strong>Issue award</strong><p>The certificate sums completed session credits.</p></li></ol></aside></section>}
      {activeTab === "sessions" && <section className="certificate-session-rules"><div className="certificate-setup-section-heading"><div><span className="eyebrow">Session completion</span><h2>Credit points & minimum attendance</h2></div></div>{!sessions.length ? <div className="account-panel d-block certificate-setup-empty"><h3>Add sessions first</h3><p>Create sessions in Event schedule, then return here to configure credit rules.</p><Link className="btn btn-outline-primary" href={`/admin/program?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Open event schedule</Link></div> : <div className="certificate-session-list">{sessions.map((session) => <form className="account-panel d-block certificate-session-card" key={session.id} onSubmit={(event) => saveSession(event, session)}><div><span className={session.rules_locked ? "role-tag status-pending" : "role-tag status-published"}>{session.rules_locked ? "Rules locked" : "Editable"}</span><h3>{session.title}</h3><p>{new Date(session.starts_at).toLocaleString()} · {session.hall?.name || "Room not assigned"}</p></div><fieldset disabled={busy || session.rules_locked}><legend className="visually-hidden">Credit rules for {session.title}</legend><div className="certificate-session-fields"><label>Session credits (0 = none)<input className="form-control mt-1" type="number" min="0" max="1000" step="0.01" required value={sessionRules[session.id]?.credits ?? "0"} onChange={(event) => setSessionRules({ ...sessionRules, [session.id]: { ...sessionRules[session.id], credits: event.target.value } })} /></label><label>Minimum attendance %<input className="form-control mt-1" type="number" min="1" max="100" step="1" required value={sessionRules[session.id]?.percent ?? "80"} onChange={(event) => setSessionRules({ ...sessionRules, [session.id]: { ...sessionRules[session.id], percent: event.target.value } })} /></label></div><button className="btn btn-sm btn-outline-primary mt-3">Save session rules</button></fieldset></form>)}</div>}</section>}
    </>}</>}
  </section></main>;
}
