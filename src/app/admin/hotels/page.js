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
    const notes = decision === "rejected"
      ? window.prompt("Provide a reason for rejecting this reservation (at least 10 characters).")
      : null;
    if (decision === "rejected" && notes === null) return;
    if (decision === "rejected" && notes.trim().length < 10) {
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

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="navbar-brand d-flex align-items-center gap-2" href="/admin">
          <span className="brand-mark"><AppIcon name="heart-pulse" /></span>
          <span>MedConf<span className="brand-dot">.</span></span>
        </Link>
        <Link className="btn btn-outline-secondary" href="/admin">Dashboard</Link>
      </header>
      <section className="workspace-content container">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <span className="eyebrow">ACCOMMODATION WORKSPACE</span>
            <h1>Hotel bookings</h1>
            <p className="text-secondary mb-0">Manage room inventory and review delegate requests. Payment is not integrated.</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <div>
              <label className="form-label" htmlFor="hotel-organization">Event team</label>
              <select id="hotel-organization" className="form-select" value={organizationId} onChange={(event) => {
                setIsLoading(true);
                setOrganizationId(event.target.value);
                setConferenceId("");
                setConferences([]);
                setHotels([]);
                setReservations([]);
                setSelectedHotelId("");
                setHotelForm(emptyHotel);
                setRoomForm(emptyRoom);
                setEditingHotelId("");
                setEditingRoomId("");
              }}>
                {organizations.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="hotel-conference">Event</label>
              <select id="hotel-conference" className="form-select" value={conferenceId} onChange={(event) => {
                setIsLoading(true);
                setConferenceId(event.target.value);
                setHotels([]);
                setReservations([]);
                setSelectedHotelId("");
                setHotelForm(emptyHotel);
                setRoomForm(emptyRoom);
                setEditingHotelId("");
                setEditingRoomId("");
              }}>
                {conferences.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </div>
          </div>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading hotel workspace...</p></div>
        ) : organizations.length === 0 ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a hotel management workspace.</p></div></div>
        ) : !conferenceId ? (
          <div className="account-panel"><div><h2>No conferences available</h2><p>Create a conference before managing accommodation.</p></div></div>
        ) : (
          <>
            <section className="account-panel d-block mb-4">
              <h2 className="h4">{editingHotelId ? "Edit hotel" : "Add a hotel"}</h2>
              <form className="row g-3 mt-1" onSubmit={handleSaveHotel}>
                <div className="admin-form-section"><h3>1. Hotel details</h3><p>Add the hotel name and address. Room types are added separately below.</p></div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="hotel-name">Hotel name</label>
                  <input id="hotel-name" className="form-control" required maxLength={180} value={hotelForm.name} onChange={(event) => setHotelForm({ ...hotelForm, name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="hotel-address">Address</label>
                  <input id="hotel-address" className="form-control" required maxLength={500} value={hotelForm.address} onChange={(event) => setHotelForm({ ...hotelForm, address: event.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="hotel-description">Description</label>
                  <textarea id="hotel-description" className="form-control" rows={2} maxLength={3000} value={hotelForm.description} onChange={(event) => setHotelForm({ ...hotelForm, description: event.target.value })} />
                </div>
                <div className="admin-form-section"><h3>2. Contact details (optional)</h3><p>Add a contact for booking questions, then choose whether to show the hotel publicly.</p></div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="hotel-email">Contact email</label>
                  <input id="hotel-email" className="form-control" type="email" maxLength={254} value={hotelForm.contact_email} onChange={(event) => setHotelForm({ ...hotelForm, contact_email: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="hotel-phone">Contact phone</label>
                  <input id="hotel-phone" className="form-control" maxLength={32} value={hotelForm.contact_phone} onChange={(event) => setHotelForm({ ...hotelForm, contact_phone: event.target.value })} />
                </div>
                <div className="col-12 form-check ms-2">
                  <input id="hotel-active" className="form-check-input" type="checkbox" checked={hotelForm.is_active} onChange={(event) => setHotelForm({ ...hotelForm, is_active: event.target.checked })} />
                  <label className="form-check-label" htmlFor="hotel-active">Publish this hotel</label>
                </div>
                <div className="col-12 d-flex gap-2">
                  <button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : editingHotelId ? "Save hotel" : "Add hotel"}</button>
                  {editingHotelId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingHotelId(""); setHotelForm(emptyHotel); }}>Cancel</button>}
                </div>
              </form>
            </section>

            <div className="row g-4 mb-4">
              <section className="col-lg-5">
                <div className="account-panel d-block h-100">
                  <h2 className="h4">{editingRoomId ? "Edit room type" : "Add room type"}</h2>
                  <p className="text-secondary">Choose a hotel, name the room type, then set guests, room count, and the full nightly rate. Payment is handled separately.</p>
                  <form className="d-grid gap-3" onSubmit={handleSaveRoom}>
                    <div>
                      <label className="form-label" htmlFor="room-hotel">Hotel</label>
                      <select id="room-hotel" className="form-select" required value={selectedHotelId} onChange={(event) => { setSelectedHotelId(event.target.value); setEditingRoomId(""); setRoomForm(emptyRoom); }}>
                        {hotels.filter((hotel) => !hotel.deleted_at).map((hotel) => <option key={hotel.id} value={hotel.id}>{hotel.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="form-label" htmlFor="room-name">Room type name</label>
                      <input id="room-name" className="form-control" required maxLength={120} value={roomForm.name} onChange={(event) => setRoomForm({ ...roomForm, name: event.target.value })} />
                    </div>
                    <div>
                      <label className="form-label" htmlFor="room-description">Description</label>
                      <textarea id="room-description" className="form-control" rows={2} maxLength={3000} value={roomForm.description} onChange={(event) => setRoomForm({ ...roomForm, description: event.target.value })} />
                    </div>
                    <div className="row g-2">
                      <div className="col-6"><label className="form-label" htmlFor="room-guests">Guests per room</label><input id="room-guests" className="form-control" type="number" min="1" max="20" required value={roomForm.max_guests} onChange={(event) => setRoomForm({ ...roomForm, max_guests: event.target.value })} /></div>
                      <div className="col-6"><label className="form-label" htmlFor="room-quantity">Rooms available</label><input id="room-quantity" className="form-control" type="number" min="1" required value={roomForm.quantity} onChange={(event) => setRoomForm({ ...roomForm, quantity: event.target.value })} /></div>
                    </div>
                    <div>
                      <label className="form-label" htmlFor="room-rate">Nightly rate ({selectedConference?.currency || "USD"})</label>
                      <input id="room-rate" className="form-control" type="number" min="0" step="0.01" required value={roomForm.nightly_fee} onChange={(event) => setRoomForm({ ...roomForm, nightly_fee: event.target.value })} />
                    </div>
                    <div className="form-check"><input id="room-active" className="form-check-input" type="checkbox" checked={roomForm.is_active} onChange={(event) => setRoomForm({ ...roomForm, is_active: event.target.checked })} /><label className="form-check-label" htmlFor="room-active">Available for requests</label></div>
                    <div className="d-flex gap-2"><button className="btn btn-primary" type="submit" disabled={isSaving || !selectedHotelId}>{isSaving ? "Saving..." : editingRoomId ? "Save room type" : "Add room type"}</button>{editingRoomId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingRoomId(""); setRoomForm(emptyRoom); }}>Cancel</button>}</div>
                  </form>
                </div>
              </section>
              <section className="col-lg-7">
                <div className="account-panel d-block h-100">
                  <h2 className="h4">Hotels and rooms</h2>
                  {hotels.length === 0 ? <p className="text-secondary mb-0">No hotels added for this conference.</p> : (
                    <div className="d-grid gap-3">
                      {hotels.map((hotel) => (
                        <article className="border rounded-3 p-3" key={hotel.id}>
                          <div className="d-flex justify-content-between gap-2">
                            <div><h3 className="h5 mb-1">{hotel.name} {hotel.deleted_at && <span className="role-tag">archived</span>}</h3><p className="text-secondary mb-2">{hotel.address}</p></div>
                            <div className="d-flex gap-2">{!hotel.deleted_at && <><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editHotel(hotel)}>Edit</button><button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === hotel.id} onClick={() => handleArchiveHotel(hotel)}>Archive</button></>}</div>
                          </div>
                          {hotel.rooms?.length ? <div className="d-grid gap-2 mt-2">{hotel.rooms.map((room) => (
                            <div className="border-top pt-2 d-flex justify-content-between gap-2" key={room.id}>
                              <div><strong>{room.name}</strong> · {room.quantity} rooms · up to {room.max_guests} guests · {formatFee(room.nightly_fee_minor, selectedConference?.currency)} / night {room.deleted_at && <span className="role-tag">archived</span>}</div>
                              <div className="d-flex gap-2 flex-shrink-0">{!room.deleted_at && <><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editRoom(hotel, room)}>Edit</button><button className="btn btn-sm btn-outline-danger" type="button" disabled={savingId === room.id} onClick={() => handleArchiveRoom(hotel, room)}>Archive</button></>}</div>
                            </div>
                          ))}</div> : <p className="small text-secondary mt-2 mb-0">No room types added.</p>}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>

            <section className="account-panel d-block">
              <h2 className="h4">Reservation requests</h2>
              {reservations.length === 0 ? <p className="text-secondary mb-0">Delegate requests will appear here.</p> : (
                <div className="d-grid gap-3">
                  {reservations.map((reservation) => (
                    <article className="border rounded-3 p-3" key={reservation.id}>
                      <div className="d-flex flex-wrap justify-content-between gap-3">
                        <div>
                          <span className={`role-tag ${reservation.status === "approved" ? "status-published" : reservation.status === "rejected" ? "status-cancelled" : ""}`}>{reservation.status}</span>
                          <h3 className="h5 mt-2 mb-1">{reservation.hotel.name} · {reservation.room.name}</h3>
                          <p className="mb-1">{reservation.delegate.name} ({reservation.delegate.email}) · {reservation.guest_count} guest(s), {reservation.room_count} room(s)</p>
                          <p className="small text-secondary mb-0">{reservation.check_in} to {reservation.check_out} · {formatFee(reservation.fee_minor, reservation.currency)}</p>
                          {reservation.decision_notes && <p className="text-secondary mt-2 mb-0">{reservation.decision_notes}</p>}
                        </div>
                        {reservation.status === "submitted" && <div className="d-flex align-items-start gap-2"><button className="btn btn-sm btn-primary" disabled={savingId === reservation.id} onClick={() => handleDecision(reservation, "approved")}>Approve</button><button className="btn btn-sm btn-outline-danger" disabled={savingId === reservation.id} onClick={() => handleDecision(reservation, "rejected")}>Reject</button></div>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
