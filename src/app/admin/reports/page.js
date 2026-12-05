"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getConferences, getOrganizations } from "@/services/conferences";
import { getConferenceReport } from "@/services/reports";
import { hasTeamPermission } from "@/services/permissions";
import { formatMinorMoney } from "@/services/money";

function formatMinor(amount, currency) {
  return formatMinorMoney(amount || 0, currency);
}

function StatusList({ title, statuses = {}, compact = false }) {
  const rows = Object.entries(statuses || {});
  return <section className="reports-status-card"><div className="reports-card-heading"><h2>{title}</h2><span>{rows.reduce((total, [, count]) => total + Number(count || 0), 0)}</span></div>{rows.length ? <ul>{rows.map(([status, total]) => <li key={status}><span>{status.replaceAll("_", " ")}</span><strong>{total}</strong></li>)}</ul> : <p>No records yet.</p>}{compact && rows.length === 0 ? null : null}</section>;
}

function CurrencyList({ totals = [], label = "Approved value" }) {
  return <div className="reports-currency-card"><h3>{label}</h3>{totals.length ? totals.map((item) => <strong key={item.currency}>{formatMinor(item.total_minor ?? item.approved_quoted_minor ?? item.received_minor ?? 0, item.currency)} <small>{item.currency}</small></strong>) : <p>No totals recorded</p>}</div>;
}

export default function ReportsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [user, setUser] = useState(null);
  const [conferences, setConferences] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [report, setReport] = useState(null);
  const [loadedOrganizationId, setLoadedOrganizationId] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser); return getOrganizations(); })
      .then((result) => { if (active) { setOrganizations(result); setOrganizationId(result[0]?.id || ""); } })
      .catch((requestError) => { if (active) { if (requestError.response?.status === 401) router.replace("/login"); else setError(getApiError(requestError)); } })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!organizationId) return undefined;
    let active = true;
    getConferences(organizationId, { per_page: 100 })
      .then((response) => { if (active) { setConferences(response.data); setConferenceId((current) => response.data.some((item) => item.id === current) ? current : response.data[0]?.id || ""); setLoadedOrganizationId(organizationId); } })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); });
    return () => { active = false; };
  }, [organizationId]);

  async function loadReport(showRefresh = false) {
    if (!organizationId || !conferenceId) return;
    if (showRefresh) setRefreshing(true);
    setError("");
    try { setReport(await getConferenceReport(organizationId, conferenceId)); }
    catch (requestError) { setReport(null); setError(getApiError(requestError)); }
    finally { if (showRefresh) setRefreshing(false); }
  }

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;
    let active = true;
    getConferenceReport(organizationId, conferenceId)
      .then((result) => { if (active) setReport(result); })
      .catch((requestError) => { if (active) { setReport(null); setError(getApiError(requestError)); } });
    return () => { active = false; };
  }, [organizationId, conferenceId]);

  const isLoadingConferences = Boolean(organizationId && loadedOrganizationId !== organizationId && !error);
  const isLoadingReport = Boolean(organizationId && conferenceId && !report && !error);
  const abstractTotal = Object.values(report?.abstract_submissions?.by_status || {}).reduce((total, count) => total + Number(count || 0), 0);
  const registrationTotal = report?.registrations?.total ?? 0;

  return <main className="workspace-page reports-page">
    <section className="workspace-content container">
      <header className="reports-page-heading"><div><span className="eyebrow">Event intelligence</span><h1>Conference report</h1><p>Aggregate performance, attendance, finance and operations for one event.</p></div>{report && <div className="d-flex gap-2"><button className="btn btn-outline-secondary" type="button" disabled={refreshing} onClick={() => loadReport(true)}>{refreshing ? "Refreshing..." : "Refresh report"}</button><button className="btn btn-primary" type="button" onClick={() => window.print()}>Print / Save PDF</button></div>}</header>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {!isLoading && organizations.length === 0 ? <div className="account-panel d-block reports-empty"><AppIcon name="building" /><h2>No organization access</h2><p>Your account does not belong to an event organization.</p></div> : <>
        <div className="reports-event-scope"><label>Event team<select id="report-organization" className="form-select mt-2" value={organizationId} disabled={isLoading} onChange={(event) => { setOrganizationId(event.target.value); setConferences([]); setConferenceId(""); setReport(null); setLoadedOrganizationId(""); setError(""); }}>{organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}</select></label><label>Event<select id="report-conference" className="form-select mt-2" value={conferenceId} disabled={isLoadingConferences || conferences.length === 0} onChange={(event) => { setConferenceId(event.target.value); setReport(null); setError(""); }}>{conferences.map((conference) => <option value={conference.id} key={conference.id}>{conference.name}</option>)}</select></label></div>
        {isLoadingConferences || isLoadingReport ? <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading conference report...</p></div> : !isLoading && !isLoadingConferences && conferences.length === 0 ? <div className="account-panel d-block reports-empty"><h2>No conferences available</h2><p>Create or access an event first to generate its report.</p></div> : report && <>
          <div className="reports-event-banner"><div><span>Selected event</span><h2>{report.conference.name}</h2></div><div><span>Capacity</span><strong>{report.conference.capacity === null ? "Unlimited" : report.conference.capacity}</strong></div><div><span>Conference currency</span><strong>{report.conference.currency}</strong></div></div>
          <nav className="reports-tabs" aria-label="Conference report sections">
            <button type="button" className={activeTab === "overview" ? "active" : ""} onClick={() => setActiveTab("overview")}><span>1</span>Overview</button>
            <button type="button" className={activeTab === "audience" ? "active" : ""} onClick={() => setActiveTab("audience")}><span>2</span>Audience & attendance</button>
            <button type="button" className={activeTab === "finance" ? "active" : ""} onClick={() => setActiveTab("finance")}><span>3</span>Finance & partners</button>
            <button type="button" className={activeTab === "operations" ? "active" : ""} onClick={() => setActiveTab("operations")}><span>4</span>Operations</button>
            <button type="button" className={activeTab === "scientific" ? "active" : ""} onClick={() => setActiveTab("scientific")}><span>5</span>Scientific</button>
          </nav>
          {activeTab === "overview" && <section className="reports-tab-content">
            <div className="reports-kpi-grid">
              <article><span><AppIcon name="user-doctor" /></span><div><small>Registrations</small><strong>{registrationTotal}</strong><p>{report.registrations.remaining_capacity === null ? "Unlimited capacity" : `${report.registrations.remaining_capacity} seats remaining`}</p></div></article>
              <article><span><AppIcon name="qrcode" /></span><div><small>Checked in</small><strong>{report.attendance.checked_in}</strong><p>{report.attendance.entry_ready_not_checked_in} entry-ready not checked in</p></div></article>
              <article><span><AppIcon name="heart-pulse" /></span><div><small>Scientific submissions</small><strong>{abstractTotal}</strong><p>Abstract and paper activity</p></div></article>
              <article><span><AppIcon name="shield-halved" /></span><div><small>Valid certificates</small><strong>{report.certificates.valid}</strong><p>{report.certificates.revoked} revoked</p></div></article>
            </div>
            <div className="reports-card-grid"><StatusList title="Registration status" statuses={report.registrations.by_status} /><StatusList title="Invoice status" statuses={report.invoices.by_status} /><StatusList title="Abstract status" statuses={report.abstract_submissions.by_status} /><StatusList title="Speaker applications" statuses={report.speaker_applications.by_status} /></div>
            <section className="reports-detail-card"><div className="reports-card-heading"><h2>Event readiness</h2></div><div className="reports-readiness-grid"><article><span>Sessions</span><strong>{report.sessions?.length || 0}</strong><p>{report.sessions?.filter((session) => session.status === "published").length || 0} published</p></article><article><span>Meals configured</span><strong>{report.catering?.length || 0}</strong><p>{report.catering?.reduce((total, meal) => total + Number(meal.redeemed || 0), 0) || 0} redeemed</p></article><article><span>Staff on duty</span><strong>{report.staff.on_duty}</strong><p>{report.staff.active_assignments} active assignments</p></article><article><span>Floor plans</span><strong>{report.exhibition_allocation?.floor_plans || 0}</strong><p>{report.exhibition_allocation?.mapped_booths || 0} mapped booths</p></article></div></section>
          </section>}
          {activeTab === "audience" && <section className="reports-tab-content">
            <div className="reports-card-grid"><section className="reports-status-card"><div className="reports-card-heading"><h2>Registrations by category</h2></div>{report.registrations.by_category?.length ? <div className="reports-category-list">{report.registrations.by_category.map((category, index) => <article key={category.category_id || index}><div><strong>{category.category_name}</strong><span>{category.total} total</span></div><p>{Object.entries(category.by_status).map(([status, total]) => `${status}: ${total}`).join(" · ")}</p></article>)}</div> : <p>No registrations yet.</p>}</section><section className="reports-status-card"><div className="reports-card-heading"><h2>Check-ins by gate</h2><span>{report.attendance.checked_in}</span></div>{report.attendance.by_gate?.length ? <ul>{report.attendance.by_gate.map((gate) => <li key={gate.gate}><span>{gate.gate}</span><strong>{gate.total}</strong></li>)}</ul> : <p>No check-ins yet.</p>}</section></div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Attendance position</h2></div><div className="reports-readiness-grid"><article><span>Paid not checked in</span><strong>{report.attendance.paid_not_checked_in}</strong></article><article><span>Entry-ready not checked in</span><strong>{report.attendance.entry_ready_not_checked_in}</strong></article><article><span>Onsite registrations</span><strong>{report.registrations.onsite_total || 0}</strong></article><article><span>Registration groups</span><strong>{report.registration_groups.total}</strong></article></div><p className="reports-note">Entry-ready includes approved, payment-cleared or payment-optional registrations with an active pass.</p></div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Session attendance</h2></div>{report.sessions?.length ? <div className="reports-table"><table><thead><tr><th>Session</th><th>Status</th><th>Entries</th><th>On site</th><th>Completed</th></tr></thead><tbody>{report.sessions.map((session) => <tr key={session.id}><td>{session.title}</td><td>{session.status}</td><td>{session.checked_in}</td><td>{session.on_site}</td><td>{session.completed}</td></tr>)}</tbody></table></div> : <p>No sessions scheduled.</p>}</div>
          </section>}
          {activeTab === "finance" && <section className="reports-tab-content">
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Invoice totals by currency</h2></div>{report.invoices.totals_by_currency?.length ? <div className="reports-table"><table><thead><tr><th>Currency</th><th>Paid</th><th>Outstanding</th><th>Refunded</th></tr></thead><tbody>{report.invoices.totals_by_currency.map((item) => <tr key={item.currency}><td>{item.currency}</td><td>{formatMinor(item.paid_minor, item.currency)}</td><td>{formatMinor(item.outstanding_minor, item.currency)}</td><td>{formatMinor(item.refunded_minor, item.currency)}</td></tr>)}</tbody></table></div> : <p>No invoices yet.</p>}<p className="reports-note">Currency totals are separate. Company bills are already included in registration finance and are not added twice.</p></div>
            <div className="reports-card-grid"><section className="reports-status-card"><div className="reports-card-heading"><h2>Sponsors</h2></div>{Object.entries(report.sponsor_bookings.by_status).map(([status, total]) => <li key={status}><span>{status}</span><strong>{total}</strong></li>)}</section><section className="reports-status-card"><div className="reports-card-heading"><h2>Exhibitor stalls</h2></div>{Object.entries(report.stall_bookings.by_status).map(([status, total]) => <li key={status}><span>{status}</span><strong>{total}</strong></li>)}</section><section className="reports-status-card"><div className="reports-card-heading"><h2>Hotels</h2></div>{Object.entries(report.hotel_reservations.by_status).map(([status, total]) => <li key={status}><span>{status}</span><strong>{total}</strong></li>)}</section></div>
            <div className="reports-card-grid"><section className="reports-detail-card"><h2>Sponsor approved value</h2>{report.sponsor_bookings.approved_value_by_currency.map((item) => <p key={item.currency}>{item.currency}: <strong>{formatMinor(item.total_minor, item.currency)}</strong></p>)}</section><section className="reports-detail-card"><h2>Stall approved value</h2>{report.stall_bookings.approved_value_by_currency.map((item) => <p key={item.currency}>{item.currency}: <strong>{formatMinor(item.total_minor, item.currency)}</strong></p>)}</section><section className="reports-detail-card"><h2>Hotel approved rooms/value</h2><p>{report.hotel_reservations.approved_rooms} rooms approved</p>{report.hotel_reservations.approved_value_by_currency.map((item) => <p key={item.currency}>{item.currency}: <strong>{formatMinor(item.total_minor, item.currency)}</strong></p>)}</section></div>
            {report.booking_finance?.length > 0 && <div className="reports-detail-card"><div className="reports-card-heading"><h2>Booking finance</h2></div>{report.booking_finance.map((row) => <article className="reports-finance-row" key={`${row.source}:${row.currency}`}><strong>{row.source} · {row.currency}</strong><div><span>Approved quote {formatMinor(row.approved_quoted_minor, row.currency)}</span><span>Received {formatMinor(row.received_minor, row.currency)}</span><span>Outstanding {formatMinor(row.outstanding_minor, row.currency)}</span><span>Net after costs {formatMinor(row.net_after_recorded_costs_minor, row.currency)}</span></div></article>)}</div>}
          </section>}
          {activeTab === "operations" && <section className="reports-tab-content">
            <div className="reports-card-grid"><StatusList title="Staff" statuses={{ "active assignments": report.staff.active_assignments, "staff arrived": report.staff.checked_in, "currently on duty": report.staff.on_duty }} /><StatusList title="Meal consumption" statuses={Object.fromEntries((report.catering || []).map((meal) => [meal.name, meal.redeemed]))} /><StatusList title="Exhibition allocation" statuses={{ "floor plans": report.exhibition_allocation?.floor_plans || 0, "mapped booths": report.exhibition_allocation?.mapped_booths || 0, "pending requests": report.exhibition_allocation?.pending_requests || 0, "allocated booths": report.exhibition_allocation?.allocated_booths || 0 }} /></div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Area occupancy</h2></div>{report.access_areas?.length ? <div className="reports-table"><table><thead><tr><th>Area</th><th>Inside</th><th>Capacity</th><th>Entries</th><th>Unique attendees</th></tr></thead><tbody>{report.access_areas.map((area) => <tr key={area.id}><td>{area.name}</td><td>{area.occupancy}</td><td>{area.capacity ?? "Open"}</td><td>{area.entries}</td><td>{area.unique_attendees}</td></tr>)}</tbody></table></div> : <p>No access areas configured.</p>}<p className="reports-note">Re-entry is counted as another visit, not another registration or session credit.</p></div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Corporate and institution groups</h2></div><p>{report.registration_groups.total} groups · {report.registration_groups.invitations} invitations · {report.registration_groups.accepted_applications} submitted applications</p>{report.corporate_groups?.length ? <div className="reports-category-list">{report.corporate_groups.map((group) => <article key={group.id}><div><strong>{group.name}</strong><span>{group.reference}</span></div><p>{group.invited} invited · {group.pending_consent} pending consent · {group.applications} applications · {group.approved} approved</p></article>)}</div> : <p>No corporate registration groups.</p>}<Link href={`/admin/registration-groups?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open group registrations</Link></div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Exhibitor operations</h2></div><p>{report.exhibitor_operations?.unique_booth_visits || 0} unique attendee/booth visits · {report.exhibitor_operations?.consented_visited_leads || 0} consented visited leads</p><p>{report.exhibition_allocation?.ready_booths || 0} booths ready for setup · {report.exhibitor_operations?.staff_applications || 0} exhibitor staff applications</p>{hasTeamPermission(user, organizationId, "stalls.manage") && <Link href={`/admin/floor-plans?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open floor maps</Link>}</div>
          </section>}
          {activeTab === "scientific" && <section className="reports-tab-content">
            <div className="reports-card-grid"><StatusList title="Abstracts" statuses={report.abstract_submissions.by_status} /><StatusList title="Speaker applications" statuses={report.speaker_applications.by_status} /><StatusList title="Faculty duties" statuses={report.faculty?.duties_by_status || {}} /></div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Scientific research and certificates</h2></div><div className="reports-readiness-grid"><article><span>Valid certificates</span><strong>{report.certificates.valid}</strong></article><article><span>Revoked certificates</span><strong>{report.certificates.revoked}</strong></article><article><span>Full papers</span><strong>{report.scientific_documents?.paper_submissions || 0}</strong></article><article><span>Presentation sets</span><strong>{report.scientific_documents?.presentation_sets || 0}</strong></article></div>{hasTeamPermission(user, organizationId, "conferences.manage") && <Link href={`/admin/speaker-applications?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open speaker applications</Link>}</div>
            <div className="reports-detail-card"><div className="reports-card-heading"><h2>Country-wise registrations</h2></div>{report.registration_countries?.length ? <div className="reports-country-list">{report.registration_countries.map((row) => { const countryName = row.country_code ? new Intl.DisplayNames(["en"], { type: "region" }).of(row.country_code) : "Country not recorded"; return <div key={row.country_code || "legacy"}><span>{countryName}</span><strong>{row.total}</strong></div>; })}</div> : <p>No registrations yet.</p>}</div>
          </section>}
        </>}
      </>}
    </section>
  </main>;
}
