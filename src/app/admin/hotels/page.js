"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getConferences, getOrganizations } from "@/services/conferences";
import {
  archiveHotel,
  archiveHotelRoom,
  decideHotelReservation,
  getHotelReservations,
  getHotels,
  saveHotel,
  saveHotelRoom,
} from "@/services/hotels";

const emptyHotel = {
  name: "",
  address: "",
  description: "",
  contact_email: "",
  contact_phone: "",
  is_active: true,
};

const emptyRoom = {
  name: "",
  description: "",
  max_guests: "1",
  quantity: "1",
  nightly_fee: "0",
  is_active: true,
};

function formatFee(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
  }).format((amount || 0) / 100);
}

export default function HotelsAdminPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [hotels, setHotels] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [selectedHotelId, setSelectedHotelId] = useState("");
  const [hotelForm, setHotelForm] = useState(emptyHotel);
  const [roomForm, setRoomForm] = useState(emptyRoom);
  const [editingHotelId, setEditingHotelId] = useState("");
  const [editingRoomId, setEditingRoomId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("inventory");
  const [hotelSearch, setHotelSearch] = useState("");
  const [reservationSearch, setReservationSearch] = useState("");
  const [reservationStatus, setReservationStatus] = useState("submitted");
  const [rejectionReasons, setRejectionReasons] = useState({});

  const selectedConference = conferences.find((item) => item.id === conferenceId);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(() => getOrganizations())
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
        setConferenceId((current) => response.data.some((item) => item.id === current)
          ? current
          : response.data[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;
    let active = true;
    Promise.all([
      getHotels(organizationId, conferenceId),
      getHotelReservations(organizationId, conferenceId),
    ])
      .then(([hotelPage, reservationPage]) => {
        if (!active) return;
        setHotels(hotelPage.data);
        setReservations(reservationPage.data);
        setSelectedHotelId((current) => hotelPage.data.some((hotel) => hotel.id === current)
          ? current
          : hotelPage.data.find((hotel) => !hotel.deleted_at)?.id || "");
        setError("");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId, conferenceId]);

  async function reload() {
    const [hotelPage, reservationPage] = await Promise.all([
      getHotels(organizationId, conferenceId),
      getHotelReservations(organizationId, conferenceId),
    ]);
    setHotels(hotelPage.data);
    setReservations(reservationPage.data);
    setSelectedHotelId((current) => hotelPage.data.some((hotel) => hotel.id === current)
      ? current
      : hotelPage.data.find((hotel) => !hotel.deleted_at)?.id || "");
  }

  async function handleSaveHotel(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      await saveHotel(organizationId, conferenceId, {
        ...hotelForm,
        name: hotelForm.name.trim(),
        address: hotelForm.address.trim(),
        description: hotelForm.description.trim() || null,
        contact_email: hotelForm.contact_email.trim() || null,
        contact_phone: hotelForm.contact_phone.trim() || null,
      }, editingHotelId || null);
      setNotice(editingHotelId ? "Hotel updated." : "Hotel created.");
      setHotelForm(emptyHotel);
      setEditingHotelId("");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveRoom(event) {
    event.preventDefault();
    if (!selectedHotelId) return;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      await saveHotelRoom(organizationId, conferenceId, selectedHotelId, {
        name: roomForm.name.trim(),
        description: roomForm.description.trim() || null,
        max_guests: Number(roomForm.max_guests),
        quantity: Number(roomForm.quantity),
        nightly_fee_minor: Math.round(Number(roomForm.nightly_fee) * 100),
        is_active: roomForm.is_active,
      }, editingRoomId || null);
      setNotice(editingRoomId ? "Room type updated." : "Room type created.");
      setRoomForm(emptyRoom);
      setEditingRoomId("");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  function editHotel(hotel) {
    setEditingHotelId(hotel.id);
    setHotelForm({
      name: hotel.name,
      address: hotel.address,
      description: hotel.description || "",
      contact_email: hotel.contact_email || "",
      contact_phone: hotel.contact_phone || "",
      is_active: hotel.is_active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function editRoom(hotel, room) {
    setSelectedHotelId(hotel.id);
    setEditingRoomId(room.id);
    setRoomForm({
      name: room.name,
      description: room.description || "",
      max_guests: String(room.max_guests),
      quantity: String(room.quantity),
      nightly_fee: (room.nightly_fee_minor / 100).toFixed(2),
      is_active: room.is_active,
    });
  }

  async function handleArchiveHotel(hotel) {
    if (!window.confirm(`Archive ${hotel.name}? Existing reservations will be retained.`)) return;
    setSavingId(hotel.id);
    setError("");
    try {
      await archiveHotel(organizationId, conferenceId, hotel.id);
      setNotice(`${hotel.name} archived.`);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  async function handleArchiveRoom(hotel, room) {
    if (!window.confirm(`Archive ${room.name}? Existing reservations will be retained.`)) return;
    setSavingId(room.id);
    setError("");
    try {
      await archiveHotelRoom(organizationId, conferenceId, hotel.id, room.id);
      setNotice(`${room.name} archived.`);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  async function handleDecision(reservation, decision) {
    const notes = decision === "rejected" ? rejectionReasons[reservation.id]?.trim() || "" : null;
    if (decision === "rejected" && notes.length < 10) {
      setError("Enter a rejection reason of at least 10 characters.");
      return;
    }

    setSavingId(reservation.id);
    setError("");
    setNotice("");
    try {
      await decideHotelReservation(
        organizationId,
        conferenceId,
        reservation.id,
        decision,
        notes?.trim() || null,
      );
      setNotice(`Reservation ${decision}.`);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  const activeHotels = hotels.filter((hotel) => hotel.is_active && !hotel.deleted_at).length;
  const roomCount = hotels.reduce((total, hotel) => total + (hotel.rooms?.filter((room) => room.is_active && !room.deleted_at).length || 0), 0);
  const waitingReservations = reservations.filter((reservation) => reservation.status === "submitted").length;
  const approvedReservations = reservations.filter((reservation) => reservation.status === "approved").length;
  const hotelTerm = hotelSearch.trim().toLowerCase();
  const visibleHotels = hotels.filter((hotel) => !hotelTerm || [hotel.name, hotel.address, hotel.description].filter(Boolean).some((value) => String(value).toLowerCase().includes(hotelTerm)));
  const reservationTerm = reservationSearch.trim().toLowerCase();
  const visibleReservations = reservations.filter((reservation) => {
    const statusMatches = reservationStatus === "all" || reservation.status === reservationStatus;
    return statusMatches && (!reservationTerm || [reservation.hotel?.name, reservation.room?.name, reservation.delegate?.name, reservation.delegate?.email]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(reservationTerm)));
  });
  return (
    <main className="workspace-page">
      <header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/admin/finance">Hotel/payment finance</Link></header>
      <section className="workspace-content container">
        <header className="hotels-page-heading"><div><span className="eyebrow"><AppIcon name="building" /> Accommodation operations</span><h1>Hotels & rooms</h1><p>Add partner hotels, define room types and review delegate requests.</p></div><Link className="btn btn-outline-primary" href="/admin/finance">Open finance</Link></header>
        <div className="hotels-event-scope">
          <label>Event team<select id="hotel-organization" className="form-select mt-2" value={organizationId} onChange={(event) => { setIsLoading(true); setOrganizationId(event.target.value); setConferenceId(""); setConferences([]); setHotels([]); setReservations([]); setSelectedHotelId(""); setHotelForm(emptyHotel); setRoomForm(emptyRoom); setEditingHotelId(""); setEditingRoomId(""); }}>{organizations.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <label>Event<select id="hotel-conference" className="form-select mt-2" value={conferenceId} onChange={(event) => { setIsLoading(true); setConferenceId(event.target.value); setHotels([]); setReservations([]); setSelectedHotelId(""); setHotelForm(emptyHotel); setRoomForm(emptyRoom); setEditingHotelId(""); setEditingRoomId(""); }}>{conferences.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? <p className="account-panel d-block" role="status">Loading hotel workspace...</p>
          : organizations.length === 0 ? <div className="account-panel d-block hotels-empty"><h2>No organization access</h2><p>Your account does not have a hotel management workspace.</p></div>
          : !conferenceId ? <div className="account-panel d-block hotels-empty"><h2>Choose an event</h2><p>Select a conference before managing accommodation.</p></div>
          : <>
            <div className="hotels-summary">
              <article><span>01</span><div><small>Active hotels</small><strong>{activeHotels}</strong></div></article>
              <article><span>02</span><div><small>Active room types</small><strong>{roomCount}</strong></div></article>
              <article><span>03</span><div><small>Waiting requests</small><strong>{waitingReservations}</strong></div></article>
              <article><span>04</span><div><small>Approved stays</small><strong>{approvedReservations}</strong></div></article>
            </div>
            <nav className="hotels-tabs" aria-label="Hotel management sections">
              <button type="button" className={activeTab === "inventory" ? "active" : ""} aria-current={activeTab === "inventory" ? "page" : undefined} onClick={() => setActiveTab("inventory")}><span>1</span>Hotels & room inventory</button>
              <button type="button" className={activeTab === "reservations" ? "active" : ""} aria-current={activeTab === "reservations" ? "page" : undefined} onClick={() => setActiveTab("reservations")}><span>2</span>Room requests <b>{waitingReservations}</b></button>
            </nav>
            <div hidden={activeTab !== "inventory"}>
              <div className="hotels-inventory-layout">
                <div className="hotels-forms">
                  <form className="account-panel d-block hotels-form" onSubmit={handleSaveHotel}>
                    <div className="hotels-section-heading"><div><span className="eyebrow">{editingHotelId ? "Edit hotel" : "Step 1"}</span><h2>{editingHotelId ? "Update hotel" : "Add a hotel"}</h2></div>{editingHotelId && <span className="role-tag">Editing</span>}</div>
                    <label className="d-block mb-3">Hotel name<input className="form-control mt-2" required maxLength={180} value={hotelForm.name} onChange={(event) => setHotelForm({ ...hotelForm, name: event.target.value })} placeholder="Example: Grand Conference Hotel" /></label>
                    <label className="d-block mb-3">Address<input className="form-control mt-2" required maxLength={500} value={hotelForm.address} onChange={(event) => setHotelForm({ ...hotelForm, address: event.target.value })} /></label>
                    <label className="d-block mb-3">Description<textarea className="form-control mt-2" rows={2} maxLength={3000} value={hotelForm.description} onChange={(event) => setHotelForm({ ...hotelForm, description: event.target.value })} /></label>
                    <label className="d-block mb-3">Contact email<input className="form-control mt-2" type="email" maxLength={254} value={hotelForm.contact_email} onChange={(event) => setHotelForm({ ...hotelForm, contact_email: event.target.value })} /></label>
                    <label className="d-block mb-3">Contact phone<input className="form-control mt-2" maxLength={32} value={hotelForm.contact_phone} onChange={(event) => setHotelForm({ ...hotelForm, contact_phone: event.target.value })} /></label>
                    <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={hotelForm.is_active} onChange={(event) => setHotelForm({ ...hotelForm, is_active: event.target.checked })} /><span>Publish this hotel</span></label>
                    <div className="d-flex flex-wrap gap-2"><button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : editingHotelId ? "Save hotel" : "Add hotel"}</button>{editingHotelId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingHotelId(""); setHotelForm(emptyHotel); }}>Cancel</button>}</div>
                  </form>
                  <form className="account-panel d-block hotels-form" onSubmit={handleSaveRoom}>
                    <div className="hotels-section-heading"><div><span className="eyebrow">Step 2</span><h2>{editingRoomId ? "Edit room type" : "Add room type"}</h2></div></div>
                    <label className="d-block mb-3">Hotel<select className="form-select mt-2" required value={selectedHotelId} onChange={(event) => { setSelectedHotelId(event.target.value); setEditingRoomId(""); setRoomForm(emptyRoom); }}><option value="">Choose a hotel</option>{hotels.filter((hotel) => !hotel.deleted_at).map((hotel) => <option key={hotel.id} value={hotel.id}>{hotel.name}</option>)}</select></label>
                    <label className="d-block mb-3">Room type name<input className="form-control mt-2" required maxLength={120} value={roomForm.name} onChange={(event) => setRoomForm({ ...roomForm, name: event.target.value })} placeholder="Example: Deluxe twin" /></label>
                    <label className="d-block mb-3">Description<textarea className="form-control mt-2" rows={2} maxLength={3000} value={roomForm.description} onChange={(event) => setRoomForm({ ...roomForm, description: event.target.value })} /></label>
                    <div className="row g-2 mb-3"><div className="col-6"><label className="d-block">Maximum guests<input className="form-control mt-2" type="number" min="1" max="20" required value={roomForm.max_guests} onChange={(event) => setRoomForm({ ...roomForm, max_guests: event.target.value })} /></label></div><div className="col-6"><label className="d-block">Available rooms<input className="form-control mt-2" type="number" min="1" required value={roomForm.quantity} onChange={(event) => setRoomForm({ ...roomForm, quantity: event.target.value })} /></label></div></div>
                    <label className="d-block mb-3">Nightly rate ({selectedConference?.currency || "USD"})<input className="form-control mt-2" type="number" min="0" step="0.01" required value={roomForm.nightly_fee} onChange={(event) => setRoomForm({ ...roomForm, nightly_fee: event.target.value })} /></label>
                    <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={roomForm.is_active} onChange={(event) => setRoomForm({ ...roomForm, is_active: event.target.checked })} /><span>Available for requests</span></label>
                    <div className="d-flex flex-wrap gap-2"><button className="btn btn-primary" type="submit" disabled={isSaving || !selectedHotelId}>{isSaving ? "Saving..." : editingRoomId ? "Save room type" : "Add room type"}</button>{editingRoomId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingRoomId(""); setRoomForm(emptyRoom); }}>Cancel</button>}</div>
                  </form>
                </div>
                <section className="hotels-library">
                  <div className="hotels-section-heading"><div><span className="eyebrow">Partner inventory</span><h2>Hotels & rooms</h2></div><span className="role-tag">{visibleHotels.length} shown</span></div>
                  <div className="hotels-filter-bar"><label>Search hotels<input className="form-control mt-1" value={hotelSearch} onChange={(event) => setHotelSearch(event.target.value)} placeholder="Name, address or details" /></label></div>
                  {!hotels.length ? <div className="account-panel d-block hotels-empty"><h3>Add the first hotel</h3><p>Create the hotel first, then add room types and rates.</p></div> : !visibleHotels.length ? <div className="account-panel d-block hotels-empty"><h3>No matching hotels</h3><p>Clear the search to show all partner hotels.</p></div> : <div className="hotels-list">{visibleHotels.map((hotel) => <article className="account-panel d-block hotel-card" key={hotel.id}><div className="hotel-card-heading"><div><span className={`role-tag ${hotel.deleted_at ? "status-cancelled" : hotel.is_active ? "status-published" : ""}`}>{hotel.deleted_at ? "Archived" : hotel.is_active ? "Active" : "Inactive"}</span><h3>{hotel.name}</h3><p>{hotel.address}</p></div>{!hotel.deleted_at && <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editHotel(hotel)}>Edit</button><button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === hotel.id} onClick={() => handleArchiveHotel(hotel)}>Archive</button></div>}</div>{hotel.description && <p className="hotel-description">{hotel.description}</p>}
                    <div className="hotel-room-list">{!hotel.rooms?.length ? <p className="hotel-room-empty">No room types added yet.</p> : hotel.rooms.map((room) => <div className="hotel-room-row" key={room.id}><div><strong>{room.name}</strong><p>{room.quantity} rooms · up to {room.max_guests} guests · {formatFee(room.nightly_fee_minor, selectedConference?.currency)} / night</p><span className={room.deleted_at ? "hotel-room-inactive" : room.is_active ? "hotel-room-active" : "hotel-room-inactive"}>{room.deleted_at ? "Archived" : room.is_active ? "Available" : "Inactive"}</span></div>{!room.deleted_at && <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editRoom(hotel, room)}>Edit</button><button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === room.id} onClick={() => handleArchiveRoom(hotel, room)}>Archive</button></div>}</div>)}</div>
                  </article>)}</div>}
                </section>
              </div>
            </div>
            <section hidden={activeTab !== "reservations"}>
              <div className="hotels-section-heading"><div><span className="eyebrow">Delegate requests</span><h2>Room reservations</h2></div><span className="role-tag">{visibleReservations.length} shown</span></div>
              <p className="small text-secondary">Approval reserves a request in the workflow. Availability, saved room quotes and actual hotel/payment records remain separate operational steps.</p>
              <div className="hotels-filter-bar"><label>Search requests<input className="form-control mt-1" value={reservationSearch} onChange={(event) => setReservationSearch(event.target.value)} placeholder="Delegate, hotel or room" /></label><label>Status<select className="form-select mt-1" value={reservationStatus} onChange={(event) => setReservationStatus(event.target.value)}><option value="all">All statuses</option><option value="submitted">Waiting review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label></div>
              {!reservations.length ? <div className="account-panel d-block hotels-empty"><h3>No reservation requests yet</h3><p>Submitted delegate requests will appear here.</p></div> : !visibleReservations.length ? <div className="account-panel d-block hotels-empty"><h3>No matching requests</h3><p>Change the status or search text.</p></div> : <div className="hotel-reservations-list">{visibleReservations.map((reservation) => <article className="account-panel d-block hotel-reservation-card" key={reservation.id}><div className="hotel-reservation-heading"><div><span className={`role-tag ${reservation.status === "approved" ? "status-published" : reservation.status === "rejected" ? "status-cancelled" : ""}`}>{reservation.status}</span><h3>{reservation.hotel?.name} · {reservation.room?.name}</h3><p>{reservation.delegate?.name} · {reservation.delegate?.email}</p></div><strong>{formatFee(reservation.fee_minor, reservation.currency)}</strong></div><div className="hotel-reservation-meta"><span><b>{reservation.guest_count}</b> guests</span><span><b>{reservation.room_count}</b> rooms</span><span>{reservation.check_in} → {reservation.check_out}</span></div>{reservation.decision_notes && <p className="hotel-decision-feedback"><strong>Decision feedback:</strong> {reservation.decision_notes}</p>}{reservation.status === "submitted" && <div className="hotel-reservation-actions"><button className="btn btn-primary" disabled={savingId === reservation.id} onClick={() => handleDecision(reservation, "approved")}>Approve request</button><label>Rejection reason (required)<textarea className="form-control mt-1" rows={2} maxLength={5000} value={rejectionReasons[reservation.id] || ""} onChange={(event) => setRejectionReasons((current) => ({ ...current, [reservation.id]: event.target.value }))} placeholder="At least 10 characters" /></label><button className="btn btn-outline-danger" disabled={savingId === reservation.id} onClick={() => handleDecision(reservation, "rejected")}>Reject request</button></div>}</article>)}</div>}
            </section>
          </>}
      </section>
    </main>
  );
}
