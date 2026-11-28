"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getMyHotelReservations } from "@/services/hotels";

function formatFee(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
  }).format((amount || 0) / 100);
}

export default function MyHotelReservationsPage() {
  const router = useRouter();
  const [reservations, setReservations] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(() => getMyHotelReservations())
      .then((response) => {
        if (active) setReservations(response.data);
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
        <span className="eyebrow">ACCOMMODATION</span>
        <h1>My hotel bookings</h1>
        <p className="text-secondary">Track your accommodation requests and organizer decisions.</p>
        <p><Link href="/conferences">Browse conferences</Link></p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading hotel reservations...</p></div>
        ) : reservations.length === 0 ? (
          <div className="account-panel"><div><h2>No hotel reservations yet</h2><p>Browse a conference to see its accommodation options.</p><Link href="/conferences">Browse conferences</Link></div></div>
        ) : (
          <div className="d-grid gap-3">
            {reservations.map((reservation) => (
              <article className="account-panel" key={reservation.id}>
                <div>
                  <span className={`role-tag ${reservation.status === "approved" ? "status-published" : reservation.status === "rejected" ? "status-cancelled" : ""}`}>{reservation.status}</span>
                  <h2 className="h5 mt-2 mb-1">{reservation.hotel.name} · {reservation.room.name}</h2>
                  <p className="mb-1"><Link href={`/conferences/${encodeURIComponent(reservation.conference.slug)}`}>{reservation.conference.name}</Link></p>
                  <small className="text-secondary">{reservation.check_in} to {reservation.check_out} · {reservation.guest_count} guest(s) · {reservation.room_count} room(s)</small>
                  <p className="mt-2 mb-1"><strong>{formatFee(reservation.fee_minor, reservation.currency)}</strong></p>
                  {reservation.decision_notes && <p className="text-secondary mb-0">{reservation.decision_notes}</p>}
                  <p className="small text-secondary mt-2 mb-0">This amount is an estimate; payment is not processed or recorded here.</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </EventDashboardShell>
  );
}
