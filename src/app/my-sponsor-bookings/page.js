"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import BookingFinance from "@/components/BookingFinance";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getMySponsorBookings } from "@/services/sponsors";

function formatFee(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
  }).format((amount || 0) / 100);
}

export default function MySponsorBookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(() => getMySponsorBookings())
      .then((response) => {
        if (active) setBookings(response.data);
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

  return (
    <EventDashboardShell personal>
      <section className="workspace-content personal-tool-content">
        <span className="eyebrow">PARTNER APPLICATIONS</span>
        <h1>My sponsorship requests</h1>
        <p className="text-secondary">Track sponsor and exhibitor package decisions.</p>
        <p><Link href="/conferences">Browse conferences</Link></p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading applications...</p></div>
        ) : bookings.length === 0 ? (
          <div className="account-panel"><div><h2>No sponsor applications yet</h2><p>Browse a conference to view its partnership opportunities.</p><Link href="/conferences">Browse conferences</Link></div></div>
        ) : (
          <div className="d-grid gap-3">
            {bookings.map((booking) => (
              <article className="account-panel" key={booking.id}>
                <div>
                  <span className={`role-tag ${booking.status === "approved" ? "status-published" : booking.status === "rejected" ? "status-cancelled" : ""}`}>{booking.status}</span>
                  <h2 className="h5 mt-2 mb-1">{booking.package.name} · {booking.company_name}</h2>
                  <p className="mb-1"><Link href={`/conferences/${encodeURIComponent(booking.conference.slug)}`}>{booking.conference.name}</Link></p>
                  <small className="text-secondary">{formatFee(booking.fee_minor, booking.currency)} · Submitted {new Date(booking.submitted_at).toLocaleDateString()}</small>
                  {booking.decision_notes && <p className="text-secondary mt-2 mb-0">{booking.decision_notes}</p>}
                  <p className="small text-secondary mt-2 mb-0">Booking finance: {booking.payment_status}{booking.booking_invoice_number ? ` / ${booking.booking_invoice_number}` : ""}. Online charging is not integrated; verified payments are recorded by the event finance team.</p>
                </div>
              </article>
            ))}
          </div>
        )}
        {!isLoading && !error && <BookingFinance source="sponsor" />}
      </section>
    </EventDashboardShell>
  );
}
