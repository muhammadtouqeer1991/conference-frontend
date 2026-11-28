"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventDashboardShell from "@/components/EventDashboardShell";
import RegistrationIdentityReveal from "@/components/RegistrationIdentityReveal";
import { getApiError } from "@/services/auth";
import useEventSession from "@/services/use-event-session";
import { QRCodeSVG } from "qrcode.react";
import { cancelRegistration, getMyPasses, getMyRegistrations } from "@/services/registrations";
import { formatMinorMoney } from "@/services/money";
import { registrationNextStep } from "@/services/registration-progress";

function formatFee(amount, currency) {
  return formatMinorMoney(amount || 0, currency || "USD");
}

export default function MyRegistrationsPage() {
  const { user } = useEventSession();
  return <EventDashboardShell personal>{user && <RegistrationContent key={user.id} />}</EventDashboardShell>;
}

function Pagination({ label, page, lastPage, onChange, disabled }) {
  if (lastPage <= 1) return null;
  return <nav className="d-flex align-items-center gap-2 mt-3" aria-label={`${label} pages`}>
    <button className="btn btn-sm btn-outline-secondary" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
    <span>Page {page} of {lastPage}</span>
    <button className="btn btn-sm btn-outline-secondary" disabled={disabled || page >= lastPage} onClick={() => onChange(page + 1)}>Next</button>
  </nav>;
}

function RegistrationContent() {
  const router = useRouter();
  const [registrations, setRegistrations] = useState([]);
  const [passes, setPasses] = useState([]);
  const [registrationPage, setRegistrationPage] = useState(1);
  const [passPage, setPassPage] = useState(1);
  const [registrationLastPage, setRegistrationLastPage] = useState(1);
  const [passLastPage, setPassLastPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [cancellingId, setCancellingId] = useState("");
  const [copyNotice, setCopyNotice] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([getMyRegistrations(registrationPage), getMyPasses(passPage)])
      .then(([registrationResponse, passResponse]) => {
        if (!active) return;
        setRegistrations(registrationResponse.data);
        setPasses(passResponse.data);
        setRegistrationLastPage(registrationResponse.meta.last_page);
        setPassLastPage(passResponse.meta.last_page);
        if (registrationPage > registrationResponse.meta.last_page) setRegistrationPage(registrationResponse.meta.last_page);
        if (passPage > passResponse.meta.last_page) setPassPage(passResponse.meta.last_page);
        setLoadFailed(false);
        setError("");
      })
      .catch((requestError) => {
        if (!active) return;
        setLoadFailed(true);
        if (requestError.response?.status === 401) {
          setError("Your session has expired. Sign in again to view your applications.");
          router.replace("/login?redirect=%2Fmy-registrations");
        } else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [registrationPage, passPage, revision, router]);

  function changePage(setPage, page) {
    setIsLoading(true);
    setPage(page);
  }

  function refresh() {
    setIsLoading(true);
    setRevision((value) => value + 1);
  }

  async function handleCancel(registration) {
    if (!window.confirm(`Cancel application ${registration.registration_number}?`)) return;
    setError("");
    setNotice("");
    setCancellingId(registration.id);
    try {
      await cancelRegistration(registration.id);
      setNotice("Application cancelled.");
      refresh();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setCancellingId("");
    }
  }

  async function handleCopyPass(token) {
    setError("");
    setCopyNotice("");
    try {
      await navigator.clipboard.writeText(token);
      setCopyNotice("Pass code copied. A check-in desk can scan the QR or enter this code.");
    } catch {
      setError("Could not copy the pass code. Select and copy the code manually.");
    }
  }

  return (
    <section>
        <span className="eyebrow">DELEGATE WORKSPACE</span>
        <h1>My registrations &amp; passes</h1>
        <p className="text-secondary">Follow your application, review decision, invoice and entry pass in one place.</p>
        <Link className="btn btn-outline-secondary mb-3" href="/conferences">Browse conferences</Link>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {copyNotice && <div className="alert alert-info" role="status">{copyNotice}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading your applications...</p></div>
        ) : loadFailed ? (
          <button className="btn btn-outline-secondary" type="button" onClick={refresh}>Try again</button>
        ) : (
          <>
            {passes.length > 0 && (
              <section className="mb-4">
                <h2 className="delegate-section-title">Conference passes</h2>
                <div className="row g-3">
                  {passes.map((pass) => (
                    <div className="col-md-6" key={pass.id}>
                      <article className="account-panel delegate-pass-card align-items-start">
                        {pass.status === "active" && <div className="pass-qr" aria-label={`Entry pass QR code for ${pass.conference.name}`}>
                          <QRCodeSVG value={pass.qr_token} size={160} level="M" marginSize={2} />
                        </div>}
                        <div className="delegate-pass-details">
                          <span className={`role-tag ${pass.status !== "active" ? "" : pass.checked_in_at ? "status-completed" : "status-published"}`}>
                            {pass.status !== "active" ? "Pass not active" : pass.checked_in_at ? "Checked in" : "Valid pass"}
                          </span>
                          <h2 className="mt-2">{pass.conference.name}</h2>
                          <p className="event-organizer-label">Organized by <strong>{pass.conference.organization_name}</strong></p>
                          <strong className="d-block">{pass.attendee_name}</strong>
                          <p className="text-secondary mb-1">{pass.category} · {pass.registration_number}</p>
                          <p className="small">{pass.type_label} / QR version {pass.qr_version}</p>
                          <p className="small text-secondary">{pass.conference.starts_at ? new Date(pass.conference.starts_at).toLocaleString() : "Date to be announced"}</p>
                          {pass.checked_in_at && <p className="small text-secondary">Checked in {new Date(pass.checked_in_at).toLocaleString()}</p>}
                          {pass.status === "active" && !pass.checked_in_at && <p className="small">Show this QR code at the event entrance.</p>}
                          <div className="delegate-pass-actions">
                            {pass.status === "active" && <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => handleCopyPass(pass.qr_token)}>
                              Copy pass code
                            </button>}
                            {pass.status === "active" && <Link className="btn btn-sm btn-primary" href={`/passes/${encodeURIComponent(pass.id)}`}>Print entry card</Link>}
                          </div>
                        </div>
                      </article>
                    </div>
                  ))}
                </div>
                <Pagination label="Pass" page={passPage} lastPage={passLastPage} disabled={Boolean(cancellingId)} onChange={(page) => changePage(setPassPage, page)} />
              </section>
            )}
            {registrations.length === 0 ? (
              <div className="account-panel">
                <div className="admin-shortcut-icon"><AppIcon name="calendar-days" /></div>
                <div>
                  <h2>{passes.length > 0 ? "No applications to review" : "No applications yet"}</h2>
                  <p>{passes.length > 0 ? "Your issued passes are shown above." : "Browse upcoming events and apply to attend."}</p>
                  {passes.length === 0 && <Link className="btn btn-primary" href="/conferences">Browse conferences</Link>}
                </div>
              </div>
            ) : (
              <div className="d-grid gap-3">
                <h2 className="delegate-section-title">Applications</h2>
                {registrations.map((registration) => (
                  <article className="account-panel delegate-application-card d-block" key={registration.id}>
                    <div className="d-flex flex-wrap justify-content-between gap-3">
                      <div>
                        <span className="role-tag">{registration.status}</span>
                        <h2 className="mt-2">{registration.conference?.name}</h2>
                        <p className="event-organizer-label">Organized by <strong>{registration.conference?.organization_name}</strong></p>
                        <p className="text-secondary mb-1">{registration.category?.name} · {registration.registration_number}</p>
                        <p><strong>Next step:</strong> {registrationNextStep(registration)}</p>
                        <p className="small">Country: {registration.country_code || "Not recorded (legacy)"}{registration.membership_number ? ` / Membership: ${registration.membership_number}` : ""}</p>
                        <RegistrationIdentityReveal registration={registration} />
                        {registration.group && <p className="small">Group: {registration.group.name} / {registration.group.reference} — <Link href="/my-registration-groups">My group registrations</Link></p>}
                        {registration.requires_payment === false && <p className="small text-secondary">Payment is optional for your entry pass. An unpaid invoice is not proof of payment.</p>}
                        <p className="small text-secondary mb-0">Submitted {registration.submitted_at ? new Date(registration.submitted_at).toLocaleString() : "—"}</p>
                      </div>
                      <div className="text-md-end">
                        <strong>{formatFee(registration.fee_minor, registration.currency)}</strong>
                        <p className="small text-secondary mb-1">Saved pricing: {registration.pricing_snapshot?.phase || "legacy phase not recorded"}. Subsequent category rate changes do not alter this fee.</p>
                        {registration.invoice && (
                          <div className="small mt-1">
                            Invoice {registration.invoice.invoice_number} · {registration.invoice.status}
                            {registration.invoice.corporate_bill && <p>Managed through company bill {registration.invoice.corporate_bill.invoice_number} ({registration.invoice.corporate_bill.status}). Do not pay this invoice separately.</p>}
                            {registration.invoice.transactions?.length > 0 && <section className="registration-payment-history mt-3" aria-label="Payment history">
                              <strong className="d-block mb-2">Payment history</strong>
                              {registration.invoice.transactions.map((transaction) => <p key={transaction.id} className="mb-2">
                                <span className="text-capitalize">{transaction.kind.replaceAll("_", " ")}</span> · {formatFee(transaction.amount_minor, transaction.currency)}<br />
                                {transaction.method.replaceAll("_", " ")} · {transaction.reference}<br />
                                <small>{new Date(transaction.recorded_at).toLocaleString()}</small>
                              </p>)}
                            </section>}
                          </div>
                        )}
                        {registration.status === "submitted" && (
                          <button className="btn btn-sm btn-outline-danger mt-2" type="button" disabled={cancellingId === registration.id} onClick={() => handleCancel(registration)}>
                            {cancellingId === registration.id ? "Cancelling..." : "Cancel application"}
                          </button>
                        )}
                      </div>
                    </div>
                    {registration.decision_notes && <p className="border-top pt-3 mt-3 mb-0"><strong>Decision note:</strong> {registration.decision_notes}</p>}
                  </article>
                ))}
                <Pagination label="Application" page={registrationPage} lastPage={registrationLastPage} disabled={Boolean(cancellingId)} onChange={(page) => changePage(setRegistrationPage, page)} />
              </div>
            )}
          </>
        )}
      </section>
  );
}
