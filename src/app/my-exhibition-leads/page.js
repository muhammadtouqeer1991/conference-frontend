"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { api } from "@/services/api";
import { getCurrentUser, getApiError } from "@/services/auth";

const emptyOptions = { share_phone: false, share_institution: false, share_specialty: false };
const label = (booth) => `${booth.company} / Booth ${booth.booth_number} / ${booth.conference_name}`;

export default function ExhibitionLeadsPage() {
  const router = useRouter();
  const [mine, setMine] = useState(null);
  const [booths, setBooths] = useState([]);
  const [choice, setChoice] = useState("");
  const [selected, setSelected] = useState("");
  const [options, setOptions] = useState(emptyOptions);
  const [confirmed, setConfirmed] = useState(false);
  const [token, setToken] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [assignConfirmed, setAssignConfirmed] = useState(false);
  const [leads, setLeads] = useState(null);
  const [leadPage, setLeadPage] = useState(1);
  const [loadedFor, setLoadedFor] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const operatorBooth = booths.find((booth) => booth.id === selected);
  const consentBooth = mine?.choices.find((booth) => booth.id === choice);
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => Promise.all([api.get("/exhibition-leads/mine"), api.get("/exhibition-leads/operator-booths")]))
      .then(([attendee, operator]) => {
        if (!active) return;
        setMine(attendee.data.data); setBooths(operator.data.data);
        setSelected((current) => operator.data.data.some((booth) => booth.id === current) ? current : operator.data.data[0]?.id || "");
      }).catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 401) router.replace("/login");
        else setError(getApiError(failure));
      });
    return () => { active = false; };
  }, [router, revision]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    api.get(`/exhibition-allocations/${selected}/leads`, { params: { page: leadPage } }).then((response) => {
      if (active) { setLeads(response.data.data); setLoadedFor(`${selected}:${leadPage}`); }
    }).catch((failure) => { if (active) { setLeads(null); setError(getApiError(failure)); } });
    return () => { active = false; };
  }, [selected, leadPage, revision]);
  async function act(work, message) {
    setBusy(true); setError(""); setNotice("");
    try { await work(); setRevision((value) => value + 1); setNotice(message); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  function consent(e) {
    e.preventDefault();
    act(async () => {
      await api.post(`/exhibition-allocations/${choice}/contact-consent`, { ...options, confirmed });
      setConfirmed(false); setChoice(""); setOptions(emptyOptions);
    }, "Consent saved for this specific company and booth allocation. A QR scan records the visit separately.");
  }
  function selectChoice(id) {
    setChoice(id); setConfirmed(false);
    const current = mine.consents.find((consent) => consent.allocation.id === id && !consent.withdrawn_at);
    setOptions(current ? Object.fromEntries(Object.keys(emptyOptions).map((key) => [key, current[key]])) : emptyOptions);
  }
  async function scan(e) {
    e.preventDefault();
    const scannedToken = token.trim(); setToken("");
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await api.post(`/exhibition-allocations/${selected}/visit-scan`, { token: scannedToken });
      setRevision((value) => value + 1);
      setNotice(response.data.data.already_recorded ? "Visit already recorded; no duplicate created." : "Unique booth visit recorded. Contact details appear only with the attendee's separate consent.");
    } catch (failure) { setError(getApiError(failure)); } finally { setBusy(false); }
  }
  function assign(e) {
    e.preventDefault();
    act(async () => {
      await api.post(`/exhibition-allocations/${selected}/lead-operators`, { email: staffEmail.trim(), assigned: true, confirmed: assignConfirmed });
      setStaffEmail(""); setAssignConfirmed(false);
    }, "Accepted staff assigned to this specific booth. No organizer role or team membership created.");
  }
  return <EventDashboardShell personal>
    <section className="workspace-content personal-tool-content"><h1>My booth visits & contact consent</h1>
      <p><Link href="/my-exhibition">My exhibition workspace</Link></p>
      <p>Sharing is optional and specific to the named company and current booth allocation. A QR scan never grants contact consent. Name and email are shared only after both consent and a recorded visit; phone, hospital/institution and specialty each need your separate opt-in. No identity document, invoice, payment or QR is shared.</p>
      <p>Withdraw to block future contact views. Details already viewed cannot be recalled. This milestone has no contact export. Booth visits do not create entry clearance, session attendance, CME or certificates.</p>
      {error && <p className="alert alert-danger" role="alert">{error}</p>}{notice && <p className="alert alert-success" role="status">{notice}</p>}
      {!mine ? !error && <p role="status">Loading your booth consent and visits...</p> : <>
        <section className="account-panel d-block mb-4"><h2 className="h4">Choose whether to share my contact</h2>
          {!mine.choices.length ? <p>No current allocated booths for your approved, payment-cleared active registration/pass. Consent requires an active published event/team; it can be given before the event, but does not record a visit.</p> : <form onSubmit={consent}><fieldset disabled={busy}>
            <label className="d-block mb-3">Company and booth<select className="form-select" required value={choice} onChange={(e) => selectChoice(e.target.value)}><option value="">Choose a specific company / booth</option>{mine.choices.map((booth) => <option key={booth.id} value={booth.id}>{label(booth)}</option>)}</select></label>
            {Object.entries({ share_phone: "Share my phone", share_institution: "Share my hospital / institution", share_specialty: "Share my specialty" }).map(([key, title]) => <label className="d-flex gap-2 mb-2" key={key}><input type="checkbox" checked={options[key]} onChange={(e) => setOptions({ ...options, [key]: e.target.checked })} />{title} (optional)</label>)}
            <label className="d-flex gap-2 my-3"><input required type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I consent to share my name, email and selected optional details with {consentBooth ? label(consentBooth) : "the company / booth I select"}, including its explicitly assigned exhibitor staff, after my visit is scanned.</label>
            <button className="btn btn-primary" disabled={!choice}>Save my contact consent</button>
          </fieldset></form>}
          <h3 className="h5 mt-4">My saved consent</h3>{!mine.consents.length && <p>No booth contact consent given.</p>}
          {mine.consents.map((consent) => <article className="border-bottom py-2" key={consent.id}><p>{label(consent.allocation)} / {consent.withdrawn_at ? "Withdrawn" : "Consented"} / {new Date(consent.consented_at).toLocaleString()}</p>
            {!consent.withdrawn_at && <><p>Optional sharing: {[consent.share_phone && "phone", consent.share_institution && "institution", consent.share_specialty && "specialty"].filter(Boolean).join(", ") || "none"}. Use the company selector above to revise options.</p>
              <button className="btn btn-outline-danger" disabled={busy} onClick={() => act(() => api.post(`/exhibition-consents/${consent.id}/withdraw`, { confirmed: true }), "Consent withdrawn; future contact views are blocked.")}>Withdraw contact consent for {consent.allocation.company}</button></>}
          </article>)}
          <h3 className="h5 mt-4">My recorded booth visits</h3>{!mine.visits.length ? <p>No booth visit scanned yet.</p> : mine.visits.map((visit) => <p key={visit.id}>{label(visit.allocation)} / {new Date(visit.visited_at).toLocaleString()}</p>)}
        </section>
        <section className="account-panel d-block"><h2 className="h4">My exhibitor scanner & consented leads</h2>
          <p>Only the booking owner or explicitly assigned accepted staff may scan their current allocated booth. Assigned staff must remain approved, payment-cleared and hold an active pass. Scans require the attendee&apos;s approved/payment-cleared active QR, prior main-gate check-in and a live event. Repeated scans count once per attendee/allocation, not every entry/exit.</p>
          {!booths.length ? <p>No allocated booth scanner assignment. An accepted staff invitation alone does not grant lead access.</p> : <>
            <label className="d-block mb-3">My scanner booth<select className="form-select" value={selected} disabled={busy} onChange={(e) => { setSelected(e.target.value); setToken(""); setLeadPage(1); setLeads(null); setLoadedFor(""); }}>{booths.map((booth) => <option key={booth.id} value={booth.id}>{label(booth)}</option>)}</select></label>
            <form onSubmit={scan}><fieldset disabled={busy}><legend className="h5">Record unique booth visit</legend><label className="d-block mb-2">Attendee QR token<input className="form-control" autoComplete="off" type="password" maxLength={256} required value={token} onChange={(e) => setToken(e.target.value)} /></label><button className="btn btn-primary">Record visit</button></fieldset></form>
            {leads && loadedFor === `${selected}:${leadPage}` && <>
              <h3 className="h5 mt-4">Unique visitors: {leads.unique_visitors} / Consented visited leads: {leads.consented_leads}</h3>
              <button className="btn btn-outline-secondary mb-2" disabled={busy} onClick={() => { setLeads(null); setRevision((value) => value + 1); }}>Refresh current consent</button>
              <p className="small">Non-consented visits show no attendee details. Refresh to see current withdrawals; do not retain withdrawn contacts.</p>
              {leads.visits.data.map((visit) => <article key={visit.id} className="border-bottom py-2"><p>Visit: {new Date(visit.visited_at).toLocaleString()}</p>
                {!visit.contact ? <p>No active contact consent; attendee details hidden.</p> : <><p>{visit.contact.name} / {visit.contact.email}</p>{["phone", "institution", "specialty"].filter((key) => Object.hasOwn(visit.contact, key)).map((key) => <p key={key}>{key}: {visit.contact[key] || "Not supplied"}</p>)}</>}
              </article>)}
              <div className="d-flex gap-2 my-2"><button className="btn btn-outline-secondary" disabled={busy || leadPage <= 1} onClick={() => setLeadPage((value) => value - 1)}>Previous lead page</button><span>Page {leadPage} / {leads.visits.last_page}</span><button className="btn btn-outline-secondary" disabled={busy || leadPage >= leads.visits.last_page} onClick={() => setLeadPage((value) => value + 1)}>Next lead page</button></div>
              {operatorBooth?.is_owner && <section className="mt-4"><h3 className="h5">Assign accepted exhibitor staff</h3><form onSubmit={assign}><fieldset disabled={busy}>
                <label className="d-block">Accepted staff email<input className="form-control" type="email" required maxLength={254} value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} /></label>
                <label className="d-flex gap-2 my-2"><input type="checkbox" required checked={assignConfirmed} onChange={(e) => setAssignConfirmed(e.target.checked)} />Grant this staff member scanner and consented-contact access to this booth only.</label><button className="btn btn-primary">Assign booth operator</button>
              </fieldset></form>{leads.operators.map((operator) => <p className="mt-2" key={operator.id}>{operator.name} / {operator.email} <button className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => act(() => api.post(`/exhibition-allocations/${selected}/lead-operators`, { email: operator.email, assigned: false, confirmed: true }), "Booth operator removed.")}>Remove {operator.name}</button></p>)}</section>}
            </>}
          </>}
        </section>
      </>}
    </section>
  </EventDashboardShell>;
}
