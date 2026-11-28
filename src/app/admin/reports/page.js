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

function StatusSummary({ title, statuses = {} }) {
  return (
    <section className="account-panel d-block h-100">
      <h2 className="h5">{title}</h2>
      {Object.keys(statuses).length === 0 ? (
        <p className="text-secondary mb-0">No records yet.</p>
      ) : (
        <ul className="list-group list-group-flush">
          {Object.entries(statuses).map(([status, total]) => (
            <li className="list-group-item d-flex justify-content-between px-0" key={status}>
              <span className="text-capitalize">{status.replaceAll("_", " ")}</span>
              <strong>{total}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CurrencyTotals({ totals = [] }) {
  if (totals.length === 0) return <span className="text-secondary">No totals</span>;

  return (
    <ul className="list-unstyled mb-0">
      {totals.map((item) => (
        <li key={item.currency}>
          {formatMinor(item.total_minor, item.currency)}
        </li>
      ))}
    </ul>
  );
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

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser); return getOrganizations(); })
      .then((result) => {
        if (!active) return;
        setOrganizations(result);
        setOrganizationId(result[0]?.id || "");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!organizationId) return undefined;

    let active = true;

    getConferences(organizationId, { per_page: 100 })
      .then((response) => {
        if (!active) return;
        setConferences(response.data);
        setConferenceId(response.data[0]?.id || "");
        setLoadedOrganizationId(organizationId);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;

    let active = true;

    getConferenceReport(organizationId, conferenceId)
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((requestError) => {
        if (!active) return;
        setReport(null);
        setError(getApiError(requestError));
      });

    return () => {
      active = false;
    };
  }, [organizationId, conferenceId]);

  const registrationTotal = report?.registrations?.total ?? 0;
  const abstractTotal = Object.values(report?.abstract_submissions?.by_status || {})
    .reduce((total, count) => total + count, 0);
  const isLoadingConferences = Boolean(organizationId && loadedOrganizationId !== organizationId && !error);
  const isLoadingReport = Boolean(organizationId && conferenceId && !report && !error);

  return (
    <main className="workspace-page">
      <section className="workspace-content container">
        <div className="super-admin-page-heading">
          <div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Reports</p>
            <h1>Event reports</h1>
            <p>Review aggregate operations and financial totals for your conference.</p>
          </div>
        </div>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        {!isLoading && organizations.length === 0 ? (
          <div className="account-panel">
            <div className="admin-shortcut-icon"><AppIcon name="building" /></div>
            <div><h2>No organization access</h2><p>Your account does not belong to an event organization.</p></div>
          </div>
        ) : (
          <>
            <div className="account-panel mb-4">
              <div className="row g-3 w-100">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="report-organization">Event team</label>
                  <select
                    id="report-organization"
                    className="form-select"
                    value={organizationId}
                    onChange={(event) => {
                      setOrganizationId(event.target.value);
                      setConferences([]);
                      setConferenceId("");
                      setReport(null);
                      setLoadedOrganizationId("");
                      setError("");
                    }}
                    disabled={isLoading}
                  >
                    {organizations.map((organization) => (
                      <option value={organization.id} key={organization.id}>{organization.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="report-conference">Event</label>
                  <select
                    id="report-conference"
                    className="form-select"
                    value={conferenceId}
                    onChange={(event) => {
                      setConferenceId(event.target.value);
                      setReport(null);
                      setError("");
                    }}
                    disabled={isLoadingConferences || conferences.length === 0}
                  >
                    {conferences.map((conference) => (
                      <option value={conference.id} key={conference.id}>{conference.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {isLoadingReport && (
              <div className="dashboard-loading">
                <span className="spinner-border text-primary" role="status" />
                <p>Loading conference report...</p>
              </div>
            )}

            {!isLoading && !isLoadingConferences && conferences.length === 0 && (
              <div className="account-panel"><p className="mb-0">No conferences are available in this organization.</p></div>
            )}

            {report && !isLoadingReport && (
              <>
                <h2 className="h4 mb-3">{report.conference.name}</h2>
                <div className="row g-3 mb-4">
                  <div className="col-sm-6 col-xl-3">
                    <div className="account-panel d-block h-100">
                      <span className="text-secondary">Registrations</span>
                      <div className="display-6 fw-semibold">{registrationTotal}</div>
                      <small className="text-secondary">{report.registrations.remaining_capacity === null ? "Unlimited capacity" : `${report.registrations.remaining_capacity} seats remaining`}</small>
                    </div>
                  </div>
                  <div className="col-sm-6 col-xl-3">
                    <div className="account-panel d-block h-100">
                      <span className="text-secondary">Checked in</span>
                      <div className="display-6 fw-semibold">{report.attendance.checked_in}</div>
                      <small className="text-secondary">{report.attendance.paid_not_checked_in} paid registrations not checked in</small>
                      <small className="d-block text-secondary">{report.attendance.entry_ready_not_checked_in} active, entry-ready passes not checked in (including payment-optional)</small>
                    </div>
                  </div>
                  <div className="col-sm-6 col-xl-3">
                    <div className="account-panel d-block h-100">
                      <span className="text-secondary">Abstract submissions</span>
                      <div className="display-6 fw-semibold">{abstractTotal}</div>
                    </div>
                  </div>
                  <div className="col-sm-6 col-xl-3">
                    <div className="account-panel d-block h-100">
                      <span className="text-secondary">Valid certificates</span>
                      <div className="display-6 fw-semibold">{report.certificates.valid}</div>
                      <small className="text-secondary">{report.certificates.revoked} revoked</small>
                    </div>
                  </div>
                </div>

                <div className="row g-4 mb-4">
                  <div className="col-lg-6"><StatusSummary title="Registration status" statuses={report.registrations.by_status} /></div>
                  <div className="col-lg-6"><StatusSummary title="Invoice status" statuses={report.invoices.by_status} /></div>
                  <div className="col-lg-6"><StatusSummary title="Abstract status" statuses={report.abstract_submissions.by_status} /></div>
                  <div className="col-lg-6"><StatusSummary title="Speaker application status" statuses={report.speaker_applications.by_status} /></div>
                  {report.faculty && <div className="col-lg-6"><StatusSummary title="Faculty duty status" statuses={report.faculty.duties_by_status} /><p>{report.faculty.declaration_versions} private declaration versions / {report.faculty.accepted_chairs} accepted chairs / {report.faculty.accepted_moderators} accepted moderators. Versions are not unique faculty members.</p><p>{report.faculty.logistics_versions} logistics versions / {report.faculty.logistics_withdrawn_versions} withdrawn versions. These are coordination records, not tickets, room inventory, payments or distinct faculty counts.</p></div>}
                  <div className="col-lg-6">
                    <section className="account-panel d-block h-100">
                      <h2 className="h5">Invoice totals by currency</h2>
                      {report.invoices.totals_by_currency.length === 0 ? (
                        <p className="text-secondary mb-0">No invoices yet.</p>
                      ) : (
                        <div className="table-responsive">
                          <table className="table align-middle mb-0">
                            <thead><tr><th>Currency</th><th>Paid</th><th>Outstanding</th><th>Refunded</th></tr></thead>
                            <tbody>
                              {report.invoices.totals_by_currency.map((item) => (
                                <tr key={item.currency}>
                                  <th scope="row">{item.currency}</th>
                                  <td>{formatMinor(item.paid_minor, item.currency)}</td>
                                  <td>{formatMinor(item.outstanding_minor, item.currency)}</td>
                                  <td>{formatMinor(item.refunded_minor, item.currency)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </div>
                </div>

                <div className="row g-4 mb-4">
                  <div className="col-lg-6">
                    <section className="account-panel d-block h-100">
                      <h2 className="h5">Registrations by category</h2>
                      {report.registrations.by_category.length === 0 ? (
                        <p className="text-secondary mb-0">No registrations yet.</p>
                      ) : (
                        <div className="table-responsive">
                          <table className="table align-middle mb-0">
                            <thead><tr><th>Category</th><th>Total</th><th>Status breakdown</th></tr></thead>
                            <tbody>
                              {report.registrations.by_category.map((category, index) => (
                                <tr key={category.category_id || `category-${index}`}>
                                  <th scope="row">{category.category_name}</th>
                                  <td>{category.total}</td>
                                  <td>{Object.entries(category.by_status).map(([status, total]) => `${status}: ${total}`).join(", ")}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </div>
                  <div className="col-lg-6">
                    <section className="account-panel d-block h-100">
                      <h2 className="h5">Check-ins by gate</h2>
                      {report.attendance.by_gate.length === 0 ? (
                        <p className="text-secondary mb-0">No check-ins yet.</p>
                      ) : (
                        <ul className="list-group list-group-flush">
                          {report.attendance.by_gate.map((gate) => (
                            <li className="list-group-item d-flex justify-content-between px-0" key={gate.gate}>
                              <span>{gate.gate}</span><strong>{gate.total}</strong>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>
                </div>

                <h2 className="h4 mb-3">Partner operations</h2>
                <div className="row g-4 mb-4">
                  <div className="col-lg-4">
                    <StatusSummary title="Sponsor bookings" statuses={report.sponsor_bookings.by_status} />
                    <div className="account-panel mt-3 d-block">
                      <h3 className="h6">Approved value</h3>
                      <CurrencyTotals totals={report.sponsor_bookings.approved_value_by_currency} />
                    </div>
                  </div>
                  <div className="col-lg-4">
                    <StatusSummary title="Stall bookings" statuses={report.stall_bookings.by_status} />
                    <div className="account-panel mt-3 d-block">
                      <h3 className="h6">Approved value</h3>
                      <CurrencyTotals totals={report.stall_bookings.approved_value_by_currency} />
                    </div>
                  </div>
                  <div className="col-lg-4">
                    <StatusSummary title="Hotel reservations" statuses={report.hotel_reservations.by_status} />
                    <div className="account-panel mt-3 d-block">
                      <h3 className="h6">Approved value and rooms</h3>
                      <CurrencyTotals totals={report.hotel_reservations.approved_value_by_currency} />
                      <p className="text-secondary mb-0 mt-2">{report.hotel_reservations.approved_rooms} rooms approved</p>
                    </div>
                  </div>
                </div>
                <section className="account-panel d-block">
                  <h2 className="h5">Staff operations</h2>
                  <p className="mb-0">{report.staff.active_assignments} active staff assignments</p>
                  <p>{report.staff.checked_in} staff arrived / {report.staff.on_duty} currently on duty</p>
                  {hasTeamPermission(user, organizationId, "staff.manage") && <Link href={`/admin/staff-attendance?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open staff attendance</Link>}
                </section>
                <section className="account-panel d-block mt-4">
                  <h2 className="h5">Institution group registrations</h2>
                  <p>{report.registration_groups.total} groups / {report.registration_groups.invitations} invitations / {report.registration_groups.accepted_applications} submitted applications</p>
                  {hasTeamPermission(user, organizationId, "registrations.view") && <Link href={`/admin/registration-groups?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open group registrations</Link>}
                </section>
                <section className="account-panel d-block mt-4">
                  <h2 className="h5">Session attendance totals</h2>
                  {!report.sessions?.length ? <p>No sessions scheduled.</p> : <ul>{report.sessions.map((session) => <li key={session.id}>{session.title} ({session.status}): {session.checked_in} total entries / {session.on_site} inside / {session.completed} completed attendance</li>)}</ul>}
                  <h2 className="h5 mt-4">Corporate company registration totals</h2>
                  <p>Onsite applications: {report.registrations?.onsite_total || 0} (included in registration totals).</p>
                  {!report.corporate_groups?.length ? <p>No corporate registration groups.</p> : <ul>{report.corporate_groups.map((group) => <li key={group.id}>{group.name}: {group.invited} invitations / {group.pending_consent} pending consent / {group.applications} applications / {group.approved} approved
                    {!!group.bills?.length && <ul>{group.bills.map((bill) => <li key={bill.invoice_number}>{bill.invoice_number}: {formatMinor(bill.total_minor, bill.currency)} / {bill.status}</li>)}</ul>}
                  </li>)}</ul>}
                  <p className="small text-secondary">Company bills consolidate registration invoices. Their totals are already included in registration finance, not added a second time.</p>
                  <h2 className="h5 mt-4">Country-wise registrations</h2>
                  {!report.registration_countries?.length ? <p>No registrations yet.</p> : <ul>{report.registration_countries.map((row) => <li key={row.country_code || "legacy"}>{row.country_code ? new Intl.DisplayNames(["en"], { type: "region" }).of(row.country_code) : "Country not recorded (legacy)"}: {row.total}</li>)}</ul>}
                  <h2 className="h5 mt-4">Day-wise catering consumption</h2>
                  {!report.catering?.length ? <p>No meals configured.</p> : <ul>{report.catering.map((meal) => <li key={meal.id}>{meal.name}: {meal.redeemed} redeemed / {meal.is_active ? "open" : "closed"}{meal.sponsor_name ? ` / sponsor attribution: ${meal.sponsor_name}` : ""}</li>)}</ul>}
                  <h2 className="h5 mt-4">Area entry, exit & occupancy</h2>
                  {!report.access_areas?.length ? <p>No access areas configured.</p> : <ul>{report.access_areas.map((area) => <li key={area.id}>{area.name}: {area.occupancy}/{area.capacity} inside · {area.entries} entries · {area.exits} exits · {area.unique_attendees} unique attendees</li>)}</ul>}
                  <p className="small text-secondary">Re-entry counts as another visit, not another registration or session credit.</p>
                  <h2 className="h5 mt-4">Physical exhibition allocation</h2>
                  <h3 className="h5">Sponsor & stall finance</h3>{report.booking_finance?.map((row) => <p key={`${row.source}:${row.currency}`}>{row.source} / {row.currency}: approved quote {formatMinor(row.approved_quoted_minor, row.currency)} / invoiced {formatMinor(row.invoiced_minor, row.currency)} / unbilled {formatMinor(row.unbilled_minor, row.currency)} / received {formatMinor(row.received_minor, row.currency)} / refunded {formatMinor(row.refunded_minor, row.currency)} / net received {formatMinor(row.net_received_minor, row.currency)} / actual costs {formatMinor(row.recorded_cost_minor, row.currency)} / received after costs {formatMinor(row.net_after_recorded_costs_minor, row.currency)} / outstanding {formatMinor(row.outstanding_minor, row.currency)}</p>)}
                  <p className="small text-secondary">Currency totals are separate. Received after recorded costs is a booking cash contribution measure, not complete event profitability or an accounting statement.</p>
                  <p className="small">Booking receipts exclude attendee/company registration receipts. No combined currency total or profit is inferred; expenses are not yet implemented.</p>
                  {report.exhibitor_operations && <p>{report.exhibitor_operations.unique_booth_visits} unique attendee/booth-allocation visits / {report.exhibitor_operations.consented_visited_leads} visited contacts with current consent. Repeat scans do not add visits; different booths are counted separately. No contact details are included in this report.</p>}
                  {report.exhibitor_operations && <p>Exhibitor staff: {report.exhibitor_operations.staff_groups} groups / {report.exhibitor_operations.staff_applications} attendee applications. Private branding: {report.exhibitor_operations.assets} versions / {report.exhibitor_operations.approved_assets} approved versions (not separate companies or published files).</p>}
                  {report.exhibition_allocation && <p>{report.exhibition_allocation.floor_plans} floors · {report.exhibition_allocation.mapped_booths} mapped booths · {report.exhibition_allocation.pending_requests} pending requests · {report.exhibition_allocation.allocated_booths} allocated · {report.exhibition_allocation.ready_booths} ready for setup</p>}
                  <p className="small text-secondary">Physical allocations link existing stall bookings and add no extra fees or revenue. Pending requests do not hold space.</p>
                  {hasTeamPermission(user, organizationId, "stalls.manage") && <Link href={`/admin/floor-plans?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open floor maps & space utilization</Link>}
                  <Link href={`/admin/session-attendance?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Open session attendance report</Link>
                </section>
                <section className="account-panel d-block mt-4"><h2 className="h5">Private scientific files</h2><p>{report.scientific_documents.paper_submissions} abstracts with full papers / {report.scientific_documents.presentation_sets} speaker-session presentation sets / {report.scientific_documents.stored_versions} stored PDF versions</p><p className="small text-secondary">Versions are not separate papers or speakers. File access requires the relevant scientific-management permission.</p>{hasTeamPermission(user, organizationId, "conferences.manage") && <Link href={`/admin/speaker-applications?organizationId=${encodeURIComponent(organizationId)}&conferenceId=${encodeURIComponent(conferenceId)}`}>Review speaker applications & presentations</Link>}</section>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
