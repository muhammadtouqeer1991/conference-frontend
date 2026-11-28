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
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href={`/admin/certificates?organizationId=${encodeURIComponent(scope.teamId)}&conferenceId=${encodeURIComponent(scope.eventId)}`}>Issue certificates</Link></header><section className="workspace-content container">
    <h1>Certificate templates & credits</h1><p className="text-secondary">Create plain-text certificate designs and configure session-wise CME or CPD credits. Verified entry and exit must meet each session&apos;s attendance threshold. Accreditation requires organizer verification; the system does not obtain or certify it.</p><AdminEventScope scope={scope} disabled={busy} />
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!scope.loading && scope.teamId && !canManage && <p role="alert">You need Manage certificates permission for this team.</p>}
    {base && canManage && <>{!loaded ? <p role="status">Loading certificate configuration...</p> : <div className="row g-4"><div className="col-lg-6">
      <form onSubmit={saveTemplate} className="account-panel d-block"><h2 className="h4">{id ? "Edit template" : "Create template"}</h2><fieldset disabled={busy}><legend className="visually-hidden">Template details</legend>
        {[["name", "Template name", 120], ["heading", "Certificate heading", 200], ["issuer", "Issuing institution", 200], ["signatory_name", "Signatory name (optional)", 150], ["signatory_title", "Signatory title (optional)", 150]].map(([key, label, max]) => <label key={key} className="d-block mb-3">{label}<input className="form-control mt-1" required={!key.startsWith("signatory")} maxLength={max} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>)}
        <label className="d-block mb-3">Certificate type<select className="form-select mt-1" disabled={Boolean(id)} value={form.certificate_type || "participation"} onChange={(event) => setForm({ ...form, certificate_type: event.target.value })}><option value="participation">Delegate participation</option><option value="speaker">Speaker / presenter</option><option value="faculty">Faculty chair / moderator</option><option value="sponsor">Sponsor</option></select></label>
        <label className="d-block mb-3">Certificate text<textarea className="form-control mt-1" rows={4} required maxLength={2000} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></label><p className="small">Recipient and event name are printed separately. Text is literal: HTML and placeholders are not executed. Certificate type cannot be changed after template creation.</p>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />Active for new certificates</label><button className="btn btn-primary">Save template</button>{id && <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setId(""); setForm(emptyTemplate); }}>Cancel edit</button>}
      </fieldset></form>
      <section className="mt-4"><h2 className="h4">Saved templates</h2>{!templates.length ? <p>No custom templates yet. Standard participation certificates still work.</p> : templates.map((template) => <div className="d-flex justify-content-between border-bottom py-2" key={template.id}><span>{template.name} / {template.certificate_type} / {template.is_active ? "Active" : "Inactive"}</span><button className="btn btn-outline-secondary btn-sm" disabled={busy} onClick={() => { setId(template.id); setForm({ ...template, signatory_name: template.signatory_name || "", signatory_title: template.signatory_title || "" }); }}>Edit {template.name}</button></div>)}</section>
    </div><div className="col-lg-6"><section className="certificate-sheet mb-4"><span className="role-tag">Live preview — not an issued certificate</span><div className="certificate-content"><h2>{form.heading}</h2><p className="certificate-recipient">Sample attendee</p><h3>{scope.events.find((event) => event.id === scope.eventId)?.name}</h3><CertificateDetails snapshot={{ ...form, credits: null }} /><p className="small">Earned session credits appear only on issued certificates, calculated from completed attendance.</p></div></section>
      <form className="account-panel d-block" onSubmit={saveCredits}><h2 className="h4">CME / CPD accreditation</h2><p className="small">Credits are automatically summed from completed sessions, never granted by gate entry alone. Credit settings lock after the first session entry. Issued certificates never change.</p>{creditsLocked && <p className="alert alert-info">Accreditation is locked: session attendance has already started.</p>}<fieldset disabled={busy || creditsLocked}><legend className="visually-hidden">Credit settings</legend>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={credits.credits_enabled} onChange={(event) => setCredits({ ...credits, credits_enabled: event.target.checked, accreditation_confirmed: false })} />Include credits on new certificates</label>
        {credits.credits_enabled && <><label className="d-block mb-3">Credit type<select className="form-select mt-1" value={credits.credit_type} onChange={(event) => setCredits({ ...credits, credit_type: event.target.value })}><option>CME</option><option>CPD</option></select></label>
          <label className="d-block mb-3">Accrediting body<input className="form-control mt-1" required maxLength={200} value={credits.accrediting_body} onChange={(event) => setCredits({ ...credits, accrediting_body: event.target.value })} /></label><label className="d-block mb-3">Accreditation approval reference<input className="form-control mt-1" required maxLength={200} value={credits.accreditation_reference} onChange={(event) => setCredits({ ...credits, accreditation_reference: event.target.value })} /></label>
          <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={credits.accreditation_confirmed} onChange={(event) => setCredits({ ...credits, accreditation_confirmed: event.target.checked })} />I have verified authority to award these credits and confirm the accreditation details.</label></>}
        <button className="btn btn-primary">Save credit settings</button>
      </fieldset></form>
      <section className="account-panel d-block mt-4"><h2 className="h4">Session credit points & completion</h2><p className="small">Default completion is 80% of scheduled duration. Entry and exit scans are required; late exits count only time within the original session window. Each session can be entered once. Old entry-only records receive no automatic credits.</p>{!sessions.length ? <p>Add sessions in Event schedule first.</p> : sessions.map((session) => <form className="border-top py-3" key={session.id} onSubmit={(event) => saveSession(event, session)}><h3 className="h6">{session.title}</h3>{session.rules_locked && <p className="small">Rules locked after the first entry.</p>}<fieldset disabled={busy || session.rules_locked}><legend className="visually-hidden">Credit rules for {session.title}</legend><label className="d-block mb-2">Session credits (0 = no credits)<input className="form-control" type="number" min="0" max="1000" step="0.01" required value={sessionRules[session.id]?.credits ?? "0"} onChange={(event) => setSessionRules({ ...sessionRules, [session.id]: { ...sessionRules[session.id], credits: event.target.value } })} /></label><label className="d-block mb-2">Minimum attendance percentage<input className="form-control" type="number" min="1" max="100" step="1" required value={sessionRules[session.id]?.percent ?? "80"} onChange={(event) => setSessionRules({ ...sessionRules, [session.id]: { ...sessionRules[session.id], percent: event.target.value } })} /></label><button className="btn btn-outline-primary btn-sm">Save rules for {session.title}</button></fieldset></form>)}</section>
      </div></div>}</>}
  </section></main>;
}
