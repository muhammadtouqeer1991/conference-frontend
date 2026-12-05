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
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import useEventSession from "@/services/use-event-session";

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
  return <article className="account-panel d-block personal-invitation-card"><div className="personal-invitation-heading"><div><span className={`role-tag ${invitation.status === "pending" ? "status-pending" : ""}`}>{invitation.status}</span><h3>{invitation.group_name}</h3><p>{invitation.group_reference} · {invitation.conference?.name || "Event unavailable"}</p></div></div>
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
  const session = useEventSession();
  const superAdmin = Boolean(session.user?.roles?.includes("super-admin"));
  const companyAdmin = Boolean(session.user?.organizations?.some((organization) => organization.role === "conference-organizer"));
  const adminContext = superAdmin || companyAdmin;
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
  const [activeTab, setActiveTab] = useState("invitations");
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
  const pendingInvitations = invitations.filter((invitation) => invitation.status === "pending").length;
  const approvedApplications = invitations.filter((invitation) => invitation.registration_status === "approved").length;
  const coordinatedInvitations = groups.reduce((total, group) => total + group.invitations.length, 0);
  const content = <section className="workspace-content personal-tool-content personal-group-page">
    <header className="registration-groups-heading"><div><span className="eyebrow">My workspace</span><h1>Group registrations</h1><p>Accept an invitation or coordinate a hospital, institution or company attendee group.</p></div><Link className="btn btn-outline-primary" href="/conferences">Find an event</Link></header>
    <div className="registration-groups-summary personal-group-summary">
      <article><span>01</span><div><small>Invitations waiting</small><strong>{pendingInvitations}</strong></div></article>
      <article><span>02</span><div><small>Applications approved</small><strong>{approvedApplications}</strong></div></article>
      <article><span>03</span><div><small>Attendees coordinated</small><strong>{coordinatedInvitations}</strong></div></article>
    </div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
    {!loaded ? <p role="status">Loading group registrations...</p> : <>
      <nav className="workspace-tabs personal-group-tabs" aria-label="Group registration sections">
        <button type="button" className={activeTab === "invitations" ? "active" : ""} aria-current={activeTab === "invitations" ? "page" : undefined} onClick={() => setActiveTab("invitations")}><span>1</span> My invitations {pendingInvitations ? <b>{pendingInvitations}</b> : null}</button>
        <button type="button" className={activeTab === "coordinate" ? "active" : ""} aria-current={activeTab === "coordinate" ? "page" : undefined} onClick={() => setActiveTab("coordinate")}><span>2</span> Coordinate groups</button>
        <button type="button" className={activeTab === "bills" ? "active" : ""} aria-current={activeTab === "bills" ? "page" : undefined} onClick={() => setActiveTab("bills")}><span>3</span> Company bills</button>
      </nav>
      {activeTab === "invitations" && <div className="personal-group-invitations">
        <section className="personal-group-section"><div className="personal-group-section-heading"><div><span className="eyebrow">Your applications</span><h2>Invitations for me</h2></div><span className="role-tag">{invitations.length} total</span></div>{!invitations.length ? <div className="account-panel d-block registration-groups-empty"><h3>No invitations yet</h3><p>Invitations will appear here when a coordinator adds your signed-in email. An invitation is not a confirmed registration.</p></div> : invitations.map((invitation) => <InvitationForm key={`${invitation.id}:${invitation.status}`} invitation={invitation} saving={saving} onRespond={(id, details) => perform(async () => { await respondToGroupInvitation(id, details); setNotice(details.decision === "accepted" ? "Your application was submitted. Track approval and your individual invoice/pass under My registrations & passes." : "Invitation declined."); })} />)}
          {lastInvitePage > 1 && <div className="d-flex align-items-center gap-2 personal-group-pagination"><button className="btn btn-outline-secondary btn-sm" disabled={saving || invitePage === 1} onClick={() => setInvitePage(invitePage - 1)}>Previous</button><span>{invitePage} / {lastInvitePage}</span><button className="btn btn-outline-secondary btn-sm" disabled={saving || invitePage === lastInvitePage} onClick={() => setInvitePage(invitePage + 1)}>Next</button></div>}
        </section>
        <aside className="account-panel d-block personal-group-guide"><span className="eyebrow">How it works</span><ol><li><strong>Review invitation</strong><p>Check the event and coordinating group.</p></li><li><strong>Submit your own details</strong><p>Your consent and identity are required.</p></li><li><strong>Wait for approval</strong><p>Approval, payment and pass remain separate.</p></li></ol><Link className="btn btn-outline-primary w-100" href="/my-registrations">View my applications & passes</Link></aside>
      </div>}
      {activeTab === "coordinate" && <div className="personal-group-coordinate">
        <div className="personal-group-coordinate-main">
          <form className="account-panel d-block" onSubmit={(event) => { event.preventDefault(); perform(async () => {
            const created = await createRegistrationGroup(slug.trim(), { name: name.trim(), emails: parseGroupEmails(emails), confirmed });
            setName(""); setEmails(""); setConfirmed(false); setPage(1); setSelectedId(created.id);
            setNotice("Group created. Share this page with invited attendees; email delivery is not configured.");
          }); }}>
            <div className="personal-group-section-heading"><div><span className="eyebrow">Manual invitations</span><h2>Create a registration group</h2></div></div>
            <fieldset disabled={saving}>
              <legend className="visually-hidden">Group details</legend>
              {!events.length && <div className="alert alert-info">There are no open events available for group registration right now.</div>}
              <label className="d-block mb-3">Choose event<select className="form-select mt-2" required value={slug} onChange={(event) => setSlug(event.target.value)}><option value="">Choose an event open for registration</option>{events.map((event) => <option key={event.id} value={event.slug}>{event.name}</option>)}</select></label>
              <label className="d-block mb-3">Hospital / institution group name<input className="form-control mt-2" required maxLength={180} value={name} onChange={(event) => setName(event.target.value)} /></label>
              <label className="d-block mb-3">Attendee emails<textarea className="form-control mt-2" required rows={4} value={emails} onChange={(event) => setEmails(event.target.value)} /></label>
              <p className="small text-secondary">One email per line or comma-separated. Up to 50 per batch and 500 per group. No account is created automatically.</p>
              <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I am authorized to invite these attendees. Each attendee must provide their own consent.</label>
              <button className="btn btn-primary" disabled={!slug || !name.trim() || !parseGroupEmails(emails).length}>Create group & invite attendees</button>
            </fieldset>
          </form>
          <CorporateRegistrationImport key={`new:${slug}`} slug={slug} disabled={saving} onBusyChange={setSaving} onImported={(group) => { setPage(1); setSelectedId(group.id); setRevision((value) => value + 1); setNotice(`Corporate group ${group.reference} saved with ${group.invited_count} invitations. No applications or payments created.`); }} />
        </div>
        <aside className="personal-group-coordinate-side">
          <section className="account-panel d-block"><div className="personal-group-section-heading"><div><span className="eyebrow">Your groups</span><h2>Groups I coordinate</h2></div><span className="role-tag">{groups.length} total</span></div>
            {!groups.length ? <div className="personal-group-side-empty"><h3>No groups created yet</h3><p>Create a group on the left or import an authorized Excel list.</p></div> : <div className="personal-group-picker">{groups.map((group) => <button type="button" className={group.id === selectedId ? "active" : ""} key={group.id} disabled={saving} aria-pressed={group.id === selectedId} onClick={() => { setSelectedId(group.id); setExtraEmails(""); }}><strong>{group.name}</strong><small>{group.reference} · {group.conference?.name || "Event unavailable"}</small></button>)}</div>}
            {lastPage > 1 && <div className="d-flex align-items-center gap-2 personal-group-pagination"><button className="btn btn-outline-secondary btn-sm" disabled={saving || page === 1} onClick={() => { setPage(page - 1); setSelectedId(""); }}>Previous</button><span>{page} / {lastPage}</span><button className="btn btn-outline-secondary btn-sm" disabled={saving || page === lastPage} onClick={() => { setPage(page + 1); setSelectedId(""); }}>Next</button></div>}
          </section>
          {selected && <section className="account-panel d-block personal-selected-group"><div className="personal-selected-heading"><div><span className="eyebrow">{selected.is_corporate ? "Corporate group" : "Institution group"}</span><h3>{selected.name}</h3></div><Link className="btn btn-outline-secondary btn-sm" href="/my-registrations">Registration rules</Link></div>
            <p className="text-secondary">{selected.invitations.length} invited · {selected.invitations.filter((item) => item.status === "pending").length} awaiting consent · {selected.invitations.filter((item) => item.registration_status === "approved").length} approved</p>
            <div className="table-responsive"><table className="table"><thead><tr><th>Attendee</th><th>Invitation</th><th>Application</th><th>Action</th></tr></thead><tbody>{selected.invitations.map((item) => <tr key={item.id}><td>{item.email}{item.has_imported_profile && <span className="d-block small text-secondary">Imported draft</span>}</td><td><span className={`role-tag ${item.status === "pending" ? "status-pending" : ""}`}>{item.status}</span></td><td>{item.registration_number ? <>{item.registration_number}<small className="d-block text-secondary">{item.registration_status || "submitted"}</small></> : "Not submitted"}</td><td>{item.status === "pending" && <button className="btn btn-outline-danger btn-sm" disabled={saving} onClick={() => perform(async () => { await withdrawGroupInvitation(selected.id, item.id); setNotice("Unanswered invitation withdrawn."); })}>Withdraw</button>}</td></tr>)}</tbody></table></div>
            {selected.is_corporate && <CorporateRegistrationImport key={selected.id} slug={selected.conference?.slug} group={selected} disabled={saving} onBusyChange={setSaving} onImported={() => { setRevision((value) => value + 1); setNotice("Additional corporate invitations saved. Delegates must confirm their own details and consent."); }} />}
            <form className="mt-3" onSubmit={(event) => { event.preventDefault(); perform(async () => { await inviteGroupMembers(selected.id, parseGroupEmails(extraEmails)); setExtraEmails(""); setNotice("Invitations added. Share this page with attendees; no email was sent."); }); }}><label className="d-block">Invite more attendee emails<textarea className="form-control mt-2" required rows={3} value={extraEmails} disabled={saving} onChange={(event) => setExtraEmails(event.target.value)} /></label><button className="btn btn-outline-primary mt-3" disabled={saving || !parseGroupEmails(extraEmails).length}>Add invitations</button></form>
          </section>}
        </aside>
      </div>}
      {activeTab === "bills" && <section className="personal-group-bills">{loaded && <MyCorporateBills revision={revision} />}</section>}
    </>}
  </section>;

  return <EventDashboardShell
    superAdmin={adminContext}
    personal={!adminContext}
    disabled={saving}
    preserveSearch
    contentAsDiv={adminContext}
  >
    {adminContext
      ? <div className="super-admin-layout"><AdminWorkspaceSidebar section="registration-groups" disabled={saving} /><div className="super-admin-main event-management-workspace">{content}</div></div>
      : content}
  </EventDashboardShell>;
}
