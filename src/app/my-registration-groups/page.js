"use client";
import RegistrationPricing from "@/components/RegistrationPricing";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getPublicConference, getPublicDelegateCategories } from "@/services/conferences";
import { createRegistrationGroup, getOwnedGroups, getGroupInvitations, getGroupRegistrationEvents, inviteGroupMembers, withdrawGroupInvitation, respondToGroupInvitation } from "@/services/registration-groups";
import { parseGroupEmails } from "@/services/registration-group-input";
import RegistrationIdentityFields, { emptyRegistrationIdentity } from "@/components/RegistrationIdentityFields";
import CorporateRegistrationImport from "@/components/CorporateRegistrationImport";
import MyCorporateBills from "@/components/MyCorporateBills";
import EventDashboardShell from "@/components/EventDashboardShell";

function InvitationForm({ invitation, saving, onRespond }) {
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState("");
  const [conference, setConference] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [profile, setProfile] = useState({ ...emptyRegistrationIdentity, professional_title: "", specialty: "", organization_name: "", phone: "",
    ...Object.fromEntries(Object.entries(invitation.draft_profile || {}).filter(([key]) => ["country_code", "membership_number", "professional_title", "specialty", "organization_name", "phone"].includes(key))) });
  useEffect(() => {
    if (invitation.status !== "pending" || !invitation.conference) return;
    let active = true;
    Promise.all([getPublicConference(invitation.conference.slug), getPublicDelegateCategories(invitation.conference.slug)])
      .then(([event, rows]) => { if (active) { setConference(event); setCategories(rows); setCategoryId(rows.some((row) => row.id === invitation.draft_profile?.delegate_category_id) ? invitation.draft_profile.delegate_category_id : rows[0]?.id || ""); setLoaded(true); } })
      .catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(true); } });
    return () => { active = false; };
  }, [invitation.status, invitation.conference, invitation.draft_profile?.delegate_category_id]);
  const category = categories.find((item) => item.id === categoryId);
  return <article className="account-panel d-block mb-3"><h3>{invitation.group_name}</h3><p>{invitation.group_reference} / {invitation.conference?.name || "Event unavailable"} / {invitation.status}</p>
    {invitation.registration_number && <p>Application: {invitation.registration_number} — <Link href="/my-registrations">My registrations & passes</Link></p>}
    {invitation.exhibitor_staff && <p className="alert alert-info">Exhibitor staff invitation: booth booking does not waive registration fees or grant a role, entry pass or area access. Choose your own category and consent below; normal organizer approval and saved payment rules apply.</p>}
    {invitation.status === "pending" && <>{error && <p role="alert">{error}</p>}<form onSubmit={(event) => { event.preventDefault(); onRespond(invitation.id, { ...profile, decision: "accepted", delegate_category_id: categoryId, consent_accepted: consent }); }}>
      {invitation.draft_profile && <p className="alert alert-info">Your company supplied draft details for {invitation.draft_profile.name}. Review and correct them before consenting. Your signed-in account name identifies the registration; importing never changes your account.</p>}
      {!loaded ? <p role="status">Loading registration options...</p> : !error && <><label className="d-block mb-3">My registration category<select className="form-select mt-2" required value={categoryId} disabled={saving} onChange={(event) => setCategoryId(event.target.value)}>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {Object.entries({ professional_title: ["Professional title (optional)", 120], specialty: ["Specialty (optional)", 150], organization_name: ["Hospital / institution (optional)", 180], phone: ["Phone (optional)", 32] }).map(([key, [label, limit]]) => <label className="d-block mb-3" key={key}>{label}<input className="form-control mt-2" maxLength={limit} disabled={saving} value={profile[key]} onChange={(event) => setProfile({ ...profile, [key]: event.target.value })} /></label>)}
        <RegistrationIdentityFields value={profile} onChange={setProfile} disabled={saving} />
        {category && <><RegistrationPricing category={category} timezone={conference.timezone} /><p>{conference.requires_payment ? "Payment clearance is required before entry." : "Payment is optional for entry; a positive-fee invoice remains open until verified payment."}</p></>}
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required disabled={saving} checked={consent} onChange={(event) => setConsent(event.target.checked)} />I consent to submit my own conference registration and share its application status with this group coordinator.</label>
        <button className="btn btn-primary" disabled={saving || !categoryId || !consent}>Accept & submit my application</button>
      </>}
      <button type="button" className="btn btn-outline-secondary ms-2" disabled={saving} onClick={() => onRespond(invitation.id, { decision: "declined" })}>Decline invitation</button>
    </form><p className="small text-secondary mt-3">Acceptance is not approval or payment, and it reserves capacity only when the application is successfully submitted. If you already applied, use your existing individual registration; a second application is not allowed.</p></>}
  </article>;
}

export default function MyRegistrationGroupsPage() {
  const [groups, setGroups] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [slug, setSlug] = useState("");
  const [events, setEvents] = useState([]);
  const [name, setName] = useState("");
  const [emails, setEmails] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [extraEmails, setExtraEmails] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState(1);
  const [invitePage, setInvitePage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [lastInvitePage, setLastInvitePage] = useState(1);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getOwnedGroups(page), getGroupInvitations(invitePage), getGroupRegistrationEvents()]).then(([, owned, incoming, availableEvents]) => {
      if (!active) return;
      setGroups(owned.data); setInvitations(incoming.data); setLastPage(owned.last_page); setLastInvitePage(incoming.last_page);
      setEvents(availableEvents);
      setSlug((current) => {
        const requested = current || new URLSearchParams(window.location.search).get("conference");
        return availableEvents.some((event) => event.slug === requested) ? requested : availableEvents[0]?.slug || "";
      }); setLoaded(true);
    }).catch((failure) => { if (active) { setError(getApiError(failure)); setLoaded(true); } });
    return () => { active = false; };
  }, [page, invitePage, revision]);
  async function perform(action) {
    setSaving(true); setError(""); setNotice("");
    try { await action(); setRevision((value) => value + 1); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  const selected = groups.find((group) => group.id === selectedId);
  return <EventDashboardShell personal disabled={saving} preserveSearch><section className="workspace-content personal-tool-content">
    <h1>My group registrations</h1><p className="text-secondary">A hospital or institution coordinator invites attendees. Each person signs in with the invited email, accepts with their own consent, and follows normal registration review, payment and pass rules. Invitations do not reserve seats or grant account access.</p>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
    {!loaded ? <p role="status">Loading group registrations...</p> : <div className="row g-4"><div className="col-lg-6"><section><h2>Invitations for me</h2>{!invitations.length ? <p>No invitations for your signed-in email.</p> : invitations.map((invitation) => <InvitationForm key={`${invitation.id}:${invitation.status}`} invitation={invitation} saving={saving} onRespond={(id, details) => perform(async () => { await respondToGroupInvitation(id, details); setNotice(details.decision === "accepted" ? "Your application was submitted. Track approval and your individual invoice/pass under My registrations & passes." : "Invitation declined."); })} />)}
      {lastInvitePage > 1 && <div className="d-flex gap-2"><button disabled={saving || invitePage === 1} onClick={() => setInvitePage(invitePage - 1)}>Previous invitations</button><span>{invitePage} / {lastInvitePage}</span><button disabled={saving || invitePage === lastInvitePage} onClick={() => setInvitePage(invitePage + 1)}>Next invitations</button></div>}</section>
      <form className="account-panel d-block mt-4" onSubmit={(event) => { event.preventDefault(); perform(async () => {
        const created = await createRegistrationGroup(slug.trim(), { name: name.trim(), emails: parseGroupEmails(emails), confirmed }); setName(""); setEmails(""); setConfirmed(false); setPage(1); setSelectedId(created.id); setNotice("Group created. Share the group registrations page with invited attendees; email delivery is not configured.");
      }); }}><h2>Create a registration group</h2><fieldset disabled={saving}><legend className="visually-hidden">Group details</legend>
        <label className="d-block mb-3">Choose event<select className="form-select mt-2" required value={slug} onChange={(event) => setSlug(event.target.value)}><option value="">Choose an event open for registration</option>{events.map((event) => <option key={event.id} value={event.slug}>{event.name}</option>)}</select></label>
        <label className="d-block mb-3">Hospital / institution group name<input className="form-control mt-2" required maxLength={180} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="d-block mb-3">Attendee emails<textarea className="form-control mt-2" required rows={4} value={emails} onChange={(event) => setEmails(event.target.value)} /></label><p className="small">One email per line, or comma-separated. Up to 50 per batch and 500 per group. Accounts can register later using the invited email. No account is created automatically.</p>
        <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I am authorized to invite these attendees. Each attendee will provide their own registration consent.</label>
        <button className="btn btn-primary" disabled={!slug}>Create group & invite attendees</button>
      </fieldset></form>
      <CorporateRegistrationImport key={`new:${slug}`} slug={slug} disabled={saving} onBusyChange={setSaving} onImported={(group) => { setPage(1); setSelectedId(group.id); setRevision((value) => value + 1); setNotice(`Corporate group ${group.reference} saved with ${group.invited_count} invitations. No applications or payments created.`); }} />
      </div>
      <div className="col-lg-6"><h2>Groups I coordinate</h2>{!groups.length ? <p>No groups created yet.</p> : groups.map((group) => <button type="button" className="btn btn-outline-secondary d-block w-100 mb-2 text-start" key={group.id} disabled={saving} aria-pressed={group.id === selectedId} onClick={() => { setSelectedId(group.id); setExtraEmails(""); }}>{group.name} / {group.reference} / {group.conference?.name || "Event unavailable"}</button>)}
        {lastPage > 1 && <div className="d-flex gap-2"><button disabled={saving || page === 1} onClick={() => { setPage(page - 1); setSelectedId(""); }}>Previous groups</button><span>{page} / {lastPage}</span><button disabled={saving || page === lastPage} onClick={() => { setPage(page + 1); setSelectedId(""); }}>Next groups</button></div>}
        {selected && <section className="account-panel d-block mt-3"><h3>{selected.name}</h3>{selected.is_corporate && <p className="role-tag">Corporate registration group</p>}<p>{selected.invitations.length} invited / {selected.invitations.filter((item) => item.status === "pending").length} awaiting consent / {selected.invitations.filter((item) => item.registration_status === "approved").length} approved applications</p><p>This invitation list shares application status only. Company bills appear below; private attendee profiles, identity and QR tokens remain restricted.</p><div className="table-responsive"><table className="table"><thead><tr><th>Invited email</th><th>Invitation</th><th>Application</th><th>Action</th></tr></thead><tbody>{selected.invitations.map((item) => <tr key={item.id}><td>{item.email}{item.has_imported_profile && <span className="d-block small">Imported draft awaiting attendee confirmation</span>}</td><td>{item.status}</td><td>{item.registration_number || "-"} / {item.registration_status || "-"}</td><td>{item.status === "pending" && <button className="btn btn-outline-danger btn-sm" disabled={saving} onClick={() => perform(async () => { await withdrawGroupInvitation(selected.id, item.id); setNotice("Unanswered invitation withdrawn."); })}>Withdraw invitation</button>}</td></tr>)}</tbody></table></div>
          {selected.is_corporate && <CorporateRegistrationImport key={selected.id} slug={selected.conference?.slug} group={selected} disabled={saving} onBusyChange={setSaving} onImported={() => { setRevision((value) => value + 1); setNotice("Additional corporate invitations saved. Delegates must confirm their own details and consent."); }} />}
          <form className="mt-3" onSubmit={(event) => { event.preventDefault(); perform(async () => { await inviteGroupMembers(selected.id, parseGroupEmails(extraEmails)); setExtraEmails(""); setNotice("Invitations added. Share this page with attendees; no email was sent."); }); }}><label className="d-block">Invite more attendee emails<textarea className="form-control mt-2" required value={extraEmails} disabled={saving} onChange={(event) => setExtraEmails(event.target.value)} /></label><button className="btn btn-outline-primary mt-3" disabled={saving}>Add invitations</button></form>
        </section>}
      </div></div>}
    {loaded && <MyCorporateBills revision={revision} />}
  </section></EventDashboardShell>;
}
