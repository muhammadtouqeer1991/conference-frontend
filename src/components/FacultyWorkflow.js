"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

export default function FacultyWorkflow({ base = "", sessions = [], actorId = "" }) {
  const [data, setData] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [declaration, setDeclaration] = useState({ event_id: "", has_conflict: "no", details: "", confirmed: false });
  const [invite, setInvite] = useState({ session_id: "", email: "", kind: "chair", confirmed: false });
  const [reviews, setReviews] = useState({});
  const [reasons, setReasons] = useState({});
  useEffect(() => {
    let active = true;
    api.get(base ? `${base}/faculty` : "/faculty/mine")
      .then((response) => { if (active) setData(response.data.data); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, revision]);
  async function act(path, payload, message) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api.post(path, payload);
      setRevision((value) => value + 1); setNotice(message);
      setDeclaration((current) => ({ ...current, details: "", confirmed: false }));
      setInvite((current) => ({ ...current, email: "", confirmed: false }));
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  const latest = {};
  data?.declarations.forEach((record) => {
    const key = `${record.conference_id}:${record.user_id}`;
    if (!latest[key] || record.version > latest[key].version) latest[key] = record;
  });
  return <section className="account-panel d-block my-4 text-break">
    <h2 className="h4">Faculty declarations & session duties</h2>
    <p>Conflict-of-interest details are private to you and authorized event managers. Only accepted chair/moderator names appear in the public program. A reviewed declaration means the organizer acknowledged it, not that conflicts do not exist.</p>
    <p>Submit before event start. Every new declaration is an immutable version; its independent review is required for new speaker approval or duty acceptance. Existing approved speakers and accepted duties are preserved. Duties do not create registration, fee waiver, account roles, scanner access or an entry pass.</p>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}
    {notice && <p role="status" className="alert alert-success">{notice}</p>}
    {!data ? !error && <p role="status">Loading faculty records...</p> : <>
      {!base && <form onSubmit={(e) => {
        e.preventDefault();
        const event = data.events.find((item) => item.id === declaration.event_id);
        act(`/conferences/${encodeURIComponent(event.slug)}/faculty-declarations`, {
          has_conflict: declaration.has_conflict === "yes", ...(declaration.has_conflict === "yes" ? { details: declaration.details } : {}), confirmed: declaration.confirmed,
        }, "Private declaration submitted as a new version. Ask the event team to review it.");
      }}><fieldset disabled={busy}><legend className="h5">Submit my conflict-of-interest declaration</legend>
        <label className="d-block mb-2">Faculty event<select className="form-select" required value={declaration.event_id} onChange={(e) => setDeclaration({ ...declaration, event_id: e.target.value, details: "", confirmed: false })}>
          <option value="">Choose your speaker application or duty event</option>{data.events.filter((event) => event.declarations_open).map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
        </select></label>
        <label className="d-block mb-2">Do you have a conflict to disclose?<select className="form-select" value={declaration.has_conflict} onChange={(e) => setDeclaration({ ...declaration, has_conflict: e.target.value, details: "", confirmed: false })}><option value="no">No conflicts to disclose</option><option value="yes">Yes, disclose privately</option></select></label>
        {declaration.has_conflict === "yes" && <label className="d-block mb-2">Private conflict details<textarea className="form-control" required minLength={10} maxLength={5000} value={declaration.details} onChange={(e) => setDeclaration({ ...declaration, details: e.target.value })} /></label>}
        <p className="small">Disclose relevant financial/non-financial relationships. Do not include patient identifiers or unrelated personal information. A newer version needs a new review.</p>
        <label className="d-flex gap-2 mb-2"><input type="checkbox" required checked={declaration.confirmed} onChange={(e) => setDeclaration({ ...declaration, confirmed: e.target.checked })} />I personally confirm this declaration and its private organizer review.</label>
        <button className="btn btn-primary" disabled={!declaration.event_id}>Submit private declaration</button>
      </fieldset></form>}
      {base && <form onSubmit={(e) => { e.preventDefault(); act(`${base}/sessions/${encodeURIComponent(invite.session_id)}/faculty-duties`, { email: invite.email, kind: invite.kind, confirmed: invite.confirmed }, "Invitation sent in-app. The account owner must submit a reviewed declaration and explicitly accept."); }}>
        <fieldset disabled={busy}><legend className="h5">Invite a session chair or moderator</legend>
          <label className="d-block mb-2">Faculty session<select className="form-select" required value={invite.session_id} onChange={(e) => setInvite({ ...invite, session_id: e.target.value, confirmed: false })}><option value="">Choose a session</option>{sessions.filter((session) => session.status !== "cancelled").map((session) => <option key={session.id} value={session.id}>{session.title}</option>)}</select></label>
          <label className="d-block mb-2">Faculty account email<input className="form-control" type="email" required maxLength={255} value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></label>
          <label className="d-block mb-2">Faculty duty<select className="form-select" value={invite.kind} onChange={(e) => setInvite({ ...invite, kind: e.target.value })}><option value="chair">Chair</option><option value="moderator">Moderator</option></select></label>
          <label className="d-flex gap-2 mb-2"><input type="checkbox" required checked={invite.confirmed} onChange={(e) => setInvite({ ...invite, confirmed: e.target.checked })} />I confirm this invitation is not account creation, registration or access approval.</label>
          <button className="btn btn-primary">Send faculty invitation</button>
        </fieldset>
      </form>}
      <h3 className="h5 mt-4">Private declaration history</h3>
      {!data.declarations.length ? <p>No declarations submitted yet.</p> : data.declarations.map((record) => <article className="border-bottom py-3" key={record.id}>
        <h4 className="h6">{record.name} / version {record.version} / {record.status}</h4>
        {!base && <p>{data.events.find((event) => event.id === record.conference_id)?.name}</p>}
        <p>{record.has_conflict ? "Conflicts disclosed:" : "No conflicts declared."} {record.details}</p>
        <p className="small">Submitted {new Date(record.created_at).toLocaleString()}{record.reviewed_at && ` / reviewed ${new Date(record.reviewed_at).toLocaleString()}`}</p>
        {record.review_notes && <p>Organizer review: {record.review_notes}</p>}
        {base && record.status === "submitted" && record.user_id === actorId && <p>This is your declaration. Another authorized event manager must review it.</p>}
        {base && record.user_id !== actorId && record.status === "submitted" && latest[`${record.conference_id}:${record.user_id}`].id === record.id && <fieldset disabled={busy}>
          <label className="d-block mb-2">COI review notes for {record.name} version {record.version}<textarea className="form-control" minLength={10} maxLength={5000} value={reviews[record.id]?.notes || ""} onChange={(e) => setReviews({ ...reviews, [record.id]: { ...reviews[record.id], notes: e.target.value } })} /></label>
          <label className="d-flex gap-2 mb-2"><input type="checkbox" checked={reviews[record.id]?.confirmed || false} onChange={(e) => setReviews({ ...reviews, [record.id]: { ...reviews[record.id], confirmed: e.target.checked } })} />I independently reviewed this declaration; I am not its declarant.</label>
          {["reviewed", "rejected"].map((status) => <button key={status} className="btn btn-outline-primary me-2" type="button" disabled={!reviews[record.id]?.confirmed || (reviews[record.id]?.notes?.trim().length || 0) < 10} onClick={() => act(`${base}/faculty-declarations/${record.id}/review`, { status, review_notes: reviews[record.id].notes, confirmed: reviews[record.id].confirmed }, "Declaration review recorded; original version is preserved.")}>{status === "reviewed" ? "Acknowledge reviewed declaration" : "Reject declaration for revision"}</button>)}
        </fieldset>}
      </article>)}
      <h3 className="h5 mt-4">Session duty invitations & history</h3>
      <p className="small">One chair and one moderator per session; one person cannot hold both. Accepted duties and speaker assignments cannot overlap another session. Declining never requires a declaration. Organizer revocation needs a reason and must precede the session.</p>
      {!data.duties.length ? <p>No faculty duties yet.</p> : data.duties.map((duty) => <article className="border-bottom py-3" key={duty.id}>
        <h4 className="h6">{duty.name} / {duty.kind} / {duty.status}</h4><p>{duty.session_title} / {new Date(duty.starts_at).toLocaleString()} / {duty.session_status}{duty.session_archived && " / archived"}</p>
        {duty.revocation_reason && <p>Revocation reason: {duty.revocation_reason}</p>}
        {!base && duty.status === "invited" && <>{["accepted", "declined"].map((decision) => <button key={decision} className="btn btn-outline-primary me-2" disabled={busy} onClick={() => {
          if (window.confirm(`Confirm ${decision === "accepted" ? "accepting" : "declining"} your ${duty.kind} invitation for ${duty.session_title}? No registration or entry pass is granted.`)) act(`/faculty-duties/${duty.id}/respond`, { decision, confirmed: true }, `Faculty invitation ${decision}.`);
        }}>{decision === "accepted" ? "Accept faculty duty" : "Decline faculty duty"}</button>)}</>}
        {base && ["invited", "accepted"].includes(duty.status) && <fieldset disabled={busy}>
          <label className="d-block mb-2">Revocation reason for {duty.name} {duty.kind}<textarea className="form-control" maxLength={2000} value={reasons[duty.id] || ""} onChange={(e) => setReasons({ ...reasons, [duty.id]: e.target.value })} /></label>
          <button className="btn btn-outline-danger" disabled={(reasons[duty.id]?.trim().length || 0) < 10} onClick={() => {
            if (window.confirm(`Revoke ${duty.name}'s ${duty.kind} duty? Its history will remain.`)) act(`${base}/faculty-duties/${duty.id}/revoke`, { reason: reasons[duty.id], confirmed: true }, "Faculty duty revoked; history preserved.");
          }}>Revoke faculty duty</button>
        </fieldset>}
      </article>)}
    </>}
  </section>;
}
