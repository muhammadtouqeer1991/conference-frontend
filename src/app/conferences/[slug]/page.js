"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventSiteHeader from "@/components/EventSiteHeader";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getPublicConference, getPublicDelegateCategories } from "@/services/conferences";
import { submitAbstract } from "@/services/research";
import { getPublicProgram } from "@/services/program";
import { applyAsSpeaker } from "@/services/scientific";
import { getPublicSponsorPackages, submitSponsorBooking } from "@/services/sponsors";
import { getPublicHotels, submitHotelReservation } from "@/services/hotels";
import { getPublicStalls, submitStallBooking } from "@/services/stalls";
import "@/app/home.css";
import "../public-events.css";

const initialAbstractForm = {
  title: "",
  abstract_text: "",
  keywords: "",
  study_type: "original_research",
  presenting_author: "",
};

const initialSponsorForm = {
  sponsor_package_id: "",
  company_name: "",
  contact_name: "",
  contact_email: "",
  website: "",
  requirements: "",
};

const initialHotelForm = {
  hotel_room_id: "",
  check_in: "",
  check_out: "",
  guest_count: "1",
  room_count: "1",
};

const initialStallForm = {
  exhibition_stall_id: "",
  company_name: "",
  contact_name: "",
  contact_email: "",
  website: "",
  requirements: "",
};

function formatDate(value) {
  if (!value) return "To be announced";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatFee(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
  }).format((amount || 0) / 100);
}

export default function ConferenceDetailsPage() {
  return (
    <div className="organization-home public-events">
      <a className="home-skip-link" href="#public-events-content">Skip to event details</a>
      <EventSiteHeader />
      <Suspense fallback={<main id="public-events-content" className="container public-events-content"><p role="status">Loading event details...</p></main>}>
        <ConferenceDetails />
      </Suspense>
    </div>
  );
}

function ConferenceDetails() {
  const { slug } = useParams();
  const router = useRouter();
  const [conference, setConference] = useState(null);
  const [program, setProgram] = useState([]);
  const [programTrack, setProgramTrack] = useState("");
  const [programTopic, setProgramTopic] = useState("");
  const [speakerForm, setSpeakerForm] = useState({ name: "", affiliation: "", bio: "", proposed_title: "", proposal: "", consent_accepted: false });
  const [speakerError, setSpeakerError] = useState("");
  const [speakerNotice, setSpeakerNotice] = useState("");
  const [speakerSaving, setSpeakerSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [sponsorPackages, setSponsorPackages] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [stalls, setStalls] = useState([]);
  const [user, setUser] = useState(null);
  const [abstractForm, setAbstractForm] = useState(initialAbstractForm);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingAbstract, setIsSubmittingAbstract] = useState(false);
  const [abstractNotice, setAbstractNotice] = useState("");
  const [abstractError, setAbstractError] = useState("");
  const [sponsorForm, setSponsorForm] = useState(initialSponsorForm);
  const [sponsorError, setSponsorError] = useState("");
  const [sponsorNotice, setSponsorNotice] = useState("");
  const [isSubmittingSponsor, setIsSubmittingSponsor] = useState(false);
  const [hotelForm, setHotelForm] = useState(initialHotelForm);
  const [hotelError, setHotelError] = useState("");
  const [hotelNotice, setHotelNotice] = useState("");
  const [isSubmittingHotel, setIsSubmittingHotel] = useState(false);
  const [stallForm, setStallForm] = useState(initialStallForm);
  const [stallError, setStallError] = useState("");
  const [stallNotice, setStallNotice] = useState("");
  const [isSubmittingStall, setIsSubmittingStall] = useState(false);

  useEffect(() => {
    if (!slug) return undefined;
    let active = true;

    Promise.all([
      getPublicConference(slug),
      getPublicDelegateCategories(slug),
      getPublicProgram(slug),
      getPublicSponsorPackages(slug),
      getPublicHotels(slug),
      getPublicStalls(slug),
      getCurrentUser().catch((requestError) => {
        if (requestError.response?.status === 401) return null;
        throw requestError;
      }),
    ])
      .then(([event, availableCategories, sessions, packages, accommodation, exhibitionStalls, currentUser]) => {
        if (!active) return;
        setConference(event);
        setCategories(availableCategories);
        setProgram(sessions);
        setSponsorPackages(packages);
        setHotels(accommodation);
        setStalls(exhibitionStalls);
        setUser(currentUser);
        if (currentUser) {
          setAbstractForm((current) => ({ ...current, presenting_author: currentUser.name }));
          setSponsorForm((current) => ({
            ...current,
            contact_name: currentUser.name,
            contact_email: currentUser.email,
          }));
          setStallForm((current) => ({
            ...current,
            contact_name: currentUser.name,
            contact_email: currentUser.email,
          }));
        }
        if (packages[0]) {
          setSponsorForm((current) => ({ ...current, sponsor_package_id: packages[0].id }));
        }
        if (exhibitionStalls[0]) {
          setStallForm((current) => ({ ...current, exhibition_stall_id: exhibitionStalls[0].id }));
        }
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
  }, [slug]);

  useEffect(() => {
    if (!slug || !hotelForm.check_in || !hotelForm.check_out) return undefined;
    let active = true;
    getPublicHotels(slug, { check_in: hotelForm.check_in, check_out: hotelForm.check_out })
      .then((result) => {
        if (active) setHotels(result);
      })
      .catch((requestError) => {
        if (active) setHotelError(getApiError(requestError));
      });

    return () => {
      active = false;
    };
  }, [slug, hotelForm.check_in, hotelForm.check_out]);

  async function handleAbstractSubmit(event) {
    event.preventDefault();
    setAbstractError("");
    setAbstractNotice("");

    if (!user) {
      const returnPath = `/conferences/${encodeURIComponent(slug)}`;
      router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }

    setIsSubmittingAbstract(true);
    try {
      const submission = await submitAbstract(slug, {
        ...abstractForm,
        keywords: abstractForm.keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean),
      });
      setAbstractNotice(`Abstract submitted successfully. Reference: ${submission.reference}.`);
      setAbstractForm((current) => ({
        ...initialAbstractForm,
        presenting_author: current.presenting_author,
      }));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        const returnPath = `/conferences/${encodeURIComponent(slug)}`;
        router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      } else {
        setAbstractError(getApiError(requestError));
      }
    } finally {
      setIsSubmittingAbstract(false);
    }
  }

  async function handleSponsorSubmit(event) {
    event.preventDefault();
    setSponsorError("");
    setSponsorNotice("");

    if (!user) {
      const returnPath = `/conferences/${encodeURIComponent(slug)}`;
      router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }

    setIsSubmittingSponsor(true);
    try {
      const booking = await submitSponsorBooking(slug, sponsorForm);
      setSponsorNotice(`Application submitted for ${booking.package.name}.`);
      setSponsorForm((current) => ({ ...initialSponsorForm, contact_name: current.contact_name, contact_email: current.contact_email }));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        const returnPath = `/conferences/${encodeURIComponent(slug)}`;
        router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      } else {
        setSponsorError(getApiError(requestError));
      }
    } finally {
      setIsSubmittingSponsor(false);
    }
  }

  async function handleHotelReservationSubmit(event) {
    event.preventDefault();
    setHotelError("");
    setHotelNotice("");

    if (!user) {
      const returnPath = `/conferences/${encodeURIComponent(slug)}`;
      router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }

    setIsSubmittingHotel(true);
    try {
      const reservation = await submitHotelReservation(slug, {
        ...hotelForm,
        guest_count: Number(hotelForm.guest_count),
        room_count: Number(hotelForm.room_count),
      });
      setHotelNotice(`Reservation request submitted for ${reservation.hotel.name}.`);
      setHotelForm((current) => ({ ...initialHotelForm, check_in: current.check_in, check_out: current.check_out }));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        const returnPath = `/conferences/${encodeURIComponent(slug)}`;
        router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      } else {
        setHotelError(getApiError(requestError));
      }

    } finally {
      setIsSubmittingHotel(false);
    }
  }

  async function handleStallSubmit(event) {
    event.preventDefault();
    setStallError("");
    setStallNotice("");

    if (!user) {
      const returnPath = `/conferences/${encodeURIComponent(slug)}`;
      router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }

    setIsSubmittingStall(true);
    try {
      const booking = await submitStallBooking(slug, stallForm);
      setStallNotice(`Application submitted for ${booking.stall.name}.`);
      setStallForm((current) => ({
        ...initialStallForm,
        contact_name: current.contact_name,
        contact_email: current.contact_email,
      }));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        const returnPath = `/conferences/${encodeURIComponent(slug)}`;
        router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      } else {
        setStallError(getApiError(requestError));
      }
    } finally {
      setIsSubmittingStall(false);
    }
  }

  if (isLoading) {
    return <main id="public-events-content" className="container public-events-content"><div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading event details...</p></div></main>;
  }

  if (!conference) {
    return (
      <main id="public-events-content" className="workspace-content public-events-content container">
          <div className="alert alert-danger" role="alert">{error || "This conference is unavailable."}</div>
          <Link className="btn btn-outline-secondary" href="/conferences">Browse conferences</Link>
      </main>
    );
  }

  const availableRooms = hotels.flatMap((hotel) => hotel.rooms.map((room) => ({
    ...room,
    hotel_name: hotel.name,
    hotel_id: hotel.id,
  })));

  return (
    <main id="public-events-content" className="workspace-content public-events-content container">
        <Link className="back-link d-inline-block mb-3" href="/conferences"><AppIcon name="arrow-left" className="me-2" />All conferences</Link>
        <div className="public-conference-hero">
          <div className="public-conference-main">
            <span className="eyebrow">{conference.category?.name || "MEDICAL CONFERENCE"}</span>
            <p className="event-organizer-label">Organized by <strong>{conference.organization?.name}</strong></p>
            <h1>{conference.name}</h1>
            <div className="public-conference-meta">
              <span><AppIcon name="calendar-days" /><strong>{formatDate(conference.starts_at)}{conference.ends_at ? ` – ${formatDate(conference.ends_at)}` : ""}</strong></span>
              {conference.venue && <span><AppIcon name="location-dot" /><strong>{conference.venue.name}, {conference.venue.city}, {conference.venue.country}</strong></span>}
            </div>
            {conference.description && <p className="public-conference-description">{conference.description}</p>}
          </div>
          <div className="public-conference-registration">
            <div className="account-panel d-block">
              <span className="eyebrow">REGISTRATION</span>
              <h2>Join this event</h2>
              <p>Choose your delegate category and submit your application.</p>
              {conference.requires_payment === false && <p className="public-payment-note">Payment is optional for approved delegates.</p>}
              {error && <div className="alert alert-danger" role="alert">{error}</div>}
              {categories.length === 0 ? (
                <div className="alert alert-warning mb-0">Registration is currently unavailable for this event.</div>
              ) : (
                <Link className="btn btn-primary w-100" href={`/conferences/${encodeURIComponent(slug)}/register`}>Open registration form <AppIcon name="arrow-right" className="ms-2" /></Link>
              )}
              <Link className="public-group-link" href={`/my-registration-groups?conference=${encodeURIComponent(slug)}`}>Register as a hospital or institution group</Link>
            </div>
          </div>
        </div>
        <nav className="public-conference-actions" aria-label="Event actions">
          <a href="#public-event-program"><AppIcon name="calendar-days" /><span><strong>View program</strong><small>Sessions and speakers</small></span></a>
          <a href="#public-event-speaker"><AppIcon name="heart-pulse" /><span><strong>Apply as speaker</strong><small>Submit a proposal</small></span></a>
          <a href="#public-event-abstract"><AppIcon name="heart-pulse" /><span><strong>Submit abstract</strong><small>Share scientific work</small></span></a>
          <Link href={`/conferences/${encodeURIComponent(slug)}/floor-plan`}><AppIcon name="building" /><span><strong>Exhibition map</strong><small>View floor and booths</small></span></Link>
          <Link href={`/conferences/${encodeURIComponent(slug)}/publications`}><AppIcon name="shield-halved" /><span><strong>Publications</strong><small>Books and proceedings</small></span></Link>
        </nav>
          <section id="public-event-speaker" className="account-panel d-block mt-4 public-conference-section">
            <div className="public-conference-section-heading"><div><span className="eyebrow">SPEAKERS</span><h2>Apply as a speaker</h2></div></div><p className="public-section-intro">Submit a proposal for organizer review. If approved, the event team will assign a session.</p>
            {speakerError && <p role="alert" className="alert alert-danger">{speakerError}</p>}{speakerNotice && <p role="status" className="alert alert-success">{speakerNotice} <Link href="/my-speaker-applications">My speaker applications</Link></p>}
            {!user ? <div className="public-speaker-auth-actions"><Link className="btn btn-primary" href={`/register?redirect=${encodeURIComponent(`/conferences/${slug}`)}&purpose=speaker`}>Create speaker account</Link><Link className="btn btn-outline-secondary" href={`/login?redirect=${encodeURIComponent(`/conferences/${slug}`)}&purpose=speaker`}>Sign in to apply</Link></div> : new Date(conference.starts_at) <= new Date() ? <p>Speaker applications are closed because this event has started.</p> : <form onSubmit={async (event) => {
              event.preventDefault(); setSpeakerError(""); setSpeakerNotice(""); setSpeakerSaving(true);
              try { await applyAsSpeaker(slug, speakerForm); setSpeakerNotice("Application submitted for review. No entry registration or pass has been created."); setSpeakerForm({ name: "", affiliation: "", bio: "", proposed_title: "", proposal: "", consent_accepted: false }); }
              catch (failure) { setSpeakerError(getApiError(failure)); }
              finally { setSpeakerSaving(false); }
            }}><fieldset disabled={speakerSaving}><legend className="visually-hidden">Speaker application details</legend><div className="row g-3">
              <div className="col-md-6"><label className="d-block">Speaker name<input className="form-control mt-1" required maxLength={150} value={speakerForm.name} onChange={(event) => setSpeakerForm({ ...speakerForm, name: event.target.value })} /></label></div>
              <div className="col-md-6"><label className="d-block">Speaker institution (optional)<input className="form-control mt-1" maxLength={200} value={speakerForm.affiliation} onChange={(event) => setSpeakerForm({ ...speakerForm, affiliation: event.target.value })} /></label></div>
              <div className="col-12"><label className="d-block">Professional biography<textarea className="form-control mt-1" required minLength={30} maxLength={5000} rows={3} value={speakerForm.bio} onChange={(event) => setSpeakerForm({ ...speakerForm, bio: event.target.value })} /></label></div>
              <div className="col-12"><label className="d-block">Proposed talk title<input className="form-control mt-1" required minLength={10} maxLength={200} value={speakerForm.proposed_title} onChange={(event) => setSpeakerForm({ ...speakerForm, proposed_title: event.target.value })} /></label></div>
              <div className="col-12"><label className="d-block">Talk summary and learning objectives<textarea className="form-control mt-1" required minLength={100} maxLength={5000} rows={4} value={speakerForm.proposal} onChange={(event) => setSpeakerForm({ ...speakerForm, proposal: event.target.value })} /></label></div>
              <div className="col-12"><label className="d-flex gap-2"><input type="checkbox" required checked={speakerForm.consent_accepted} onChange={(event) => setSpeakerForm({ ...speakerForm, consent_accepted: event.target.checked })} />I confirm my proposal is accurate and consent to organizer review and publication of my approved speaker profile.</label></div>
            </div><button className="btn btn-primary mt-3">{speakerSaving ? "Submitting..." : "Submit speaker application"}</button></fieldset></form>}
          </section>
        {sponsorPackages.length > 0 && (
          <section className="account-panel d-block mt-4 public-conference-section">
            <span className="eyebrow">PARTNERSHIPS</span>
            <h2 className="mt-2">Sponsor and exhibitor opportunities</h2>
            <div className="row g-3 mt-1">
              {sponsorPackages.map((item) => (
                <article className="col-md-6 col-xl-4" key={item.id}>
                  <div className="border rounded-3 p-3 h-100">
                    <span className="role-tag">{item.tier || "Partner package"}</span>
                    <h3 className="h5 mt-2">{item.name}</h3>
                    <p className="text-secondary">{item.description}</p>
                    <p className="mb-0"><strong>{formatFee(item.fee_minor, item.currency)}</strong></p>
                    {item.remaining_slots !== null && <small className="text-secondary">{item.remaining_slots} slot{item.remaining_slots === 1 ? "" : "s"} remaining</small>}
                  </div>
                </article>
              ))}
            </div>
            {sponsorError && <div className="alert alert-danger mt-3" role="alert">{sponsorError}</div>}
            {sponsorNotice && <div className="alert alert-success mt-3" role="status">{sponsorNotice} <Link href="/my-sponsor-bookings">Track application</Link></div>}
            {!user ? (
              <p className="mt-3 mb-0">Sign in to apply for a sponsor or exhibitor package.</p>
            ) : (
              <form className="row g-3 mt-1" onSubmit={handleSponsorSubmit}>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="sponsor-package">Package</label>
                  <select id="sponsor-package" className="form-select" required value={sponsorForm.sponsor_package_id} onChange={(event) => setSponsorForm({ ...sponsorForm, sponsor_package_id: event.target.value })}>
                    {sponsorPackages.map((item) => (
                      <option key={item.id} value={item.id} disabled={item.remaining_slots === 0}>
                        {item.name} — {formatFee(item.fee_minor, item.currency)}{item.remaining_slots === 0 ? " (full)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="sponsor-company">Company or institution</label>
                  <input id="sponsor-company" className="form-control" required maxLength={180} value={sponsorForm.company_name} onChange={(event) => setSponsorForm({ ...sponsorForm, company_name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="sponsor-contact-name">Contact name</label>
                  <input id="sponsor-contact-name" className="form-control" required maxLength={150} value={sponsorForm.contact_name} onChange={(event) => setSponsorForm({ ...sponsorForm, contact_name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="sponsor-contact-email">Contact email</label>
                  <input id="sponsor-contact-email" className="form-control" required type="email" maxLength={254} value={sponsorForm.contact_email} onChange={(event) => setSponsorForm({ ...sponsorForm, contact_email: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="sponsor-website">Website (optional)</label>
                  <input id="sponsor-website" className="form-control" type="url" maxLength={255} value={sponsorForm.website} onChange={(event) => setSponsorForm({ ...sponsorForm, website: event.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="sponsor-requirements">Booth or partnership requirements (optional)</label>
                  <textarea id="sponsor-requirements" className="form-control" rows={3} maxLength={3000} value={sponsorForm.requirements} onChange={(event) => setSponsorForm({ ...sponsorForm, requirements: event.target.value })} />
                </div>
                <div className="col-12">
                  <p className="small text-secondary mb-0">Applications are reviewed by the event team. Approval does not record payment; fees are handled separately.</p>
                </div>
                <div className="col-12"><button className="btn btn-primary" type="submit" disabled={isSubmittingSponsor || sponsorPackages.every((item) => item.remaining_slots === 0)}>{isSubmittingSponsor ? "Submitting..." : "Apply for package"}</button></div>
              </form>
            )}
          </section>
        )}
        {hotels.length > 0 && (
          <section className="account-panel d-block mt-4 public-conference-section">
            <span className="eyebrow">ACCOMMODATION</span>
            <h2 className="mt-2">Hotel rooms</h2>
            <div className="row g-3 mt-1">
              {hotels.map((hotel) => (
                <article className="col-md-6" key={hotel.id}>
                  <div className="border rounded-3 p-3 h-100">
                    <h3 className="h5">{hotel.name}</h3>
                    <p className="text-secondary">{hotel.address}</p>
                    {hotel.description && <p>{hotel.description}</p>}
                    <div className="d-grid gap-2">
                      {hotel.rooms.map((room) => (
                        <div className="border-top pt-2" key={room.id}>
                          <strong>{room.name}</strong> · {formatFee(room.nightly_fee_minor, conference.currency)} / night
                          <div className="small text-secondary">Up to {room.max_guests} guests per room{room.available_units !== null ? ` · ${room.available_units} available for selected dates` : ""}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {hotelError && <div className="alert alert-danger mt-3" role="alert">{hotelError}</div>}
            {hotelNotice && <div className="alert alert-success mt-3" role="status">{hotelNotice} <Link href="/my-hotel-reservations">Track reservation</Link></div>}
            {!user ? (
              <p className="mt-3 mb-0">Sign in to request a hotel reservation.</p>
            ) : availableRooms.length === 0 ? (
              <p className="mt-3 mb-0">No room types are currently available.</p>
            ) : (
              <form className="row g-3 mt-1" onSubmit={handleHotelReservationSubmit}>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="hotel-room">Hotel and room type</label>
                  <select id="hotel-room" className="form-select" required value={hotelForm.hotel_room_id} onChange={(event) => setHotelForm({ ...hotelForm, hotel_room_id: event.target.value })}>
                    <option value="">Select a room</option>
                    {availableRooms.map((room) => <option key={room.id} value={room.id} disabled={room.available_units === 0}>{room.hotel_name} — {room.name}{room.available_units === 0 ? " (full for selected dates)" : ""}</option>)}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="hotel-check-in">Check-in</label>
                  <input id="hotel-check-in" className="form-control" type="date" required min={new Date().toISOString().slice(0, 10)} value={hotelForm.check_in} onChange={(event) => setHotelForm({ ...hotelForm, check_in: event.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="hotel-check-out">Check-out</label>
                  <input id="hotel-check-out" className="form-control" type="date" required min={hotelForm.check_in || new Date().toISOString().slice(0, 10)} value={hotelForm.check_out} onChange={(event) => setHotelForm({ ...hotelForm, check_out: event.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="hotel-guests">Guests</label>
                  <input id="hotel-guests" className="form-control" type="number" min="1" max="100" required value={hotelForm.guest_count} onChange={(event) => setHotelForm({ ...hotelForm, guest_count: event.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="hotel-room-count">Rooms</label>
                  <input id="hotel-room-count" className="form-control" type="number" min="1" max="10" required value={hotelForm.room_count} onChange={(event) => setHotelForm({ ...hotelForm, room_count: event.target.value })} />
                </div>
                <div className="col-12">
                  <p className="small text-secondary mb-0">Requests are reviewed by the conference team. The displayed room rate is an estimate; payment is not recorded or processed.</p>
                </div>
                <div className="col-12"><button className="btn btn-primary" type="submit" disabled={isSubmittingHotel}>{isSubmittingHotel ? "Submitting..." : "Request reservation"}</button></div>
              </form>
            )}
          </section>
        )}
        {stalls.length > 0 && (
          <section className="account-panel d-block mt-4 public-conference-section">
            <span className="eyebrow">EXHIBITION</span>
            <h2 className="mt-2">Exhibition stalls</h2>
            <div className="row g-3 mt-1">
              {stalls.map((stall) => (
                <article className="col-md-6 col-xl-4" key={stall.id}>
                  <div className="border rounded-3 p-3 h-100">
                    <h3 className="h5">{stall.name}</h3>
                    {stall.location && <p className="text-secondary mb-2">{stall.location}</p>}
                    <p className="text-secondary">{stall.description}</p>
                    <p className="mb-1"><strong>{formatFee(stall.fee_minor, stall.currency)}</strong></p>
                    {stall.remaining_slots !== null && <small className="text-secondary">{stall.remaining_slots} booth{stall.remaining_slots === 1 ? "" : "s"} remaining</small>}
                  </div>
                </article>
              ))}
            </div>
            {stallError && <div className="alert alert-danger mt-3" role="alert">{stallError}</div>}
            {stallNotice && <div className="alert alert-success mt-3" role="status">{stallNotice} <Link href="/my-stall-bookings">Track application</Link></div>}
            {!user ? (
              <p className="mt-3 mb-0">Sign in to apply for an exhibition stall.</p>
            ) : (
              <form className="row g-3 mt-1" onSubmit={handleStallSubmit}>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="exhibition-stall">Stall</label>
                  <select id="exhibition-stall" className="form-select" required value={stallForm.exhibition_stall_id} onChange={(event) => setStallForm({ ...stallForm, exhibition_stall_id: event.target.value })}>
                    {stalls.map((stall) => (
                      <option key={stall.id} value={stall.id} disabled={stall.remaining_slots === 0}>
                        {stall.name} — {formatFee(stall.fee_minor, stall.currency)}{stall.remaining_slots === 0 ? " (full)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="stall-company">Company or institution</label>
                  <input id="stall-company" className="form-control" required maxLength={180} value={stallForm.company_name} onChange={(event) => setStallForm({ ...stallForm, company_name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="stall-contact-name">Contact name</label>
                  <input id="stall-contact-name" className="form-control" required maxLength={150} value={stallForm.contact_name} onChange={(event) => setStallForm({ ...stallForm, contact_name: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="stall-contact-email">Contact email</label>
                  <input id="stall-contact-email" className="form-control" type="email" required maxLength={254} value={stallForm.contact_email} onChange={(event) => setStallForm({ ...stallForm, contact_email: event.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="stall-website">Website (optional)</label>
                  <input id="stall-website" className="form-control" type="url" maxLength={255} value={stallForm.website} onChange={(event) => setStallForm({ ...stallForm, website: event.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="stall-requirements">Booth requirements (optional)</label>
                  <textarea id="stall-requirements" className="form-control" rows={3} maxLength={3000} value={stallForm.requirements} onChange={(event) => setStallForm({ ...stallForm, requirements: event.target.value })} />
                </div>
                <div className="col-12">
                  <p className="small text-secondary mb-0">Applications are reviewed by the event team. Approval does not record payment; fees are handled separately.</p>
                </div>
                <div className="col-12"><button className="btn btn-primary" type="submit" disabled={isSubmittingStall || stalls.every((stall) => stall.remaining_slots === 0)}>{isSubmittingStall ? "Submitting..." : "Apply for stall"}</button></div>
              </form>
            )}
          </section>
        )}
        {program.length > 0 && (
          <section id="public-event-program" className="account-panel d-block mt-4 public-conference-section">
            <span className="eyebrow">SCIENTIFIC PROGRAM</span>
            <h2 className="mt-2">Program schedule</h2>
            <div className="d-grid gap-3 mt-3">
              <div className="d-flex flex-wrap gap-3 mb-3"><label>Filter by track<select className="form-select mt-2" value={programTrack} onChange={(event) => { setProgramTrack(event.target.value); setProgramTopic(""); }}><option value="">All tracks</option>{[...new Map(program.filter((session) => session.conference_track_id).map((session) => [session.conference_track_id, session.track])).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><label>Filter by topic<select className="form-select mt-2" value={programTopic} onChange={(event) => setProgramTopic(event.target.value)}><option value="">All topics</option>{[...new Map(program.filter((session) => session.topic && (!programTrack || session.conference_track_id === programTrack)).map((session) => [session.topic.id, `${session.track} / ${session.topic.name}`])).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label></div>
              {!program.some((session) => (!programTrack || session.conference_track_id === programTrack) && (!programTopic || session.conference_topic_id === programTopic)) && <p role="status">No published sessions match these filters.</p>}
              {program.filter((session) => (!programTrack || session.conference_track_id === programTrack) && (!programTopic || session.conference_topic_id === programTopic)).map((session) => (
                <article className="border-top pt-3" key={session.id}>
                  <div className="d-flex flex-wrap justify-content-between gap-2">
                    <div>
                      <span className="role-tag">{session.session_type.replaceAll("_", " ")}{session.track ? ` · ${session.track}` : ""}{session.topic ? ` / ${session.topic.name}` : ""}</span>
                      <h3 className="h5 mt-2">{session.title}</h3>
                    </div>
                    <div className="small text-secondary text-md-end">
                      <div>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: conference.timezone }).format(new Date(session.starts_at))}</div>
                      <div>until {new Intl.DateTimeFormat(undefined, { timeStyle: "short", timeZone: conference.timezone }).format(new Date(session.ends_at))}</div>
                      {session.hall && <div>{session.hall.name}</div>}
                    </div>
                  </div>
                  {session.description && <p className="text-secondary">{session.description}</p>}
                  {session.speakers.length > 0 && (
                    <p className="mb-0"><strong>Speakers:</strong> {session.speakers.map((speaker) => `${speaker.name}${speaker.affiliation ? `, ${speaker.affiliation}` : ""}`).join(" · ")}</p>
                  )}
                  {session.faculty?.map((person) => <p className="mb-0" key={person.kind}><strong>{person.kind === "chair" ? "Chair" : "Moderator"}:</strong> {person.name}</p>)}
                </article>
              ))}
            </div>
          </section>
        )}
        <section id="public-event-abstract" className="account-panel d-block mt-4 public-conference-section">
          <h2 className="mb-1">Submit scientific abstract</h2>
          <p className="text-secondary">Share your research or case report for committee review.</p>
          {abstractError && <div className="alert alert-danger" role="alert">{abstractError}</div>}
          {abstractNotice && <div className="alert alert-success" role="status">{abstractNotice} <Link href="/my-research">Track submission</Link></div>}
          {!user ? (
            <p className="mb-0">Sign in to submit and track a scientific abstract. <Link href={`/login?redirect=${encodeURIComponent(`/conferences/${encodeURIComponent(slug)}`)}`}>Sign in</Link></p>
          ) : (
            <form onSubmit={handleAbstractSubmit}>
              <div className="row g-3">
                <div className="col-md-8">
                  <label className="form-label" htmlFor="abstract-title">Abstract title</label>
                  <input id="abstract-title" className="form-control" required minLength={10} maxLength={250} value={abstractForm.title} onChange={(event) => setAbstractForm({ ...abstractForm, title: event.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="abstract-study-type">Study type</label>
                  <select id="abstract-study-type" className="form-select" value={abstractForm.study_type} onChange={(event) => setAbstractForm({ ...abstractForm, study_type: event.target.value })}>
                    <option value="original_research">Original research</option>
                    <option value="systematic_review">Systematic review</option>
                    <option value="case_report">Case report</option>
                    <option value="quality_improvement">Quality improvement</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="abstract-text">Abstract</label>
                  <textarea id="abstract-text" className="form-control" rows={8} required minLength={100} maxLength={12000} value={abstractForm.abstract_text} onChange={(event) => setAbstractForm({ ...abstractForm, abstract_text: event.target.value })} />
                  <small className="text-secondary">100–12,000 characters, including methods, results, and conclusions.</small>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="abstract-keywords">Keywords</label>
                  <input id="abstract-keywords" className="form-control" required value={abstractForm.keywords} onChange={(event) => setAbstractForm({ ...abstractForm, keywords: event.target.value })} placeholder="Separate 1–5 keywords with commas" />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="presenting-author">Presenting author</label>
                  <input id="presenting-author" className="form-control" required maxLength={150} value={abstractForm.presenting_author} onChange={(event) => setAbstractForm({ ...abstractForm, presenting_author: event.target.value })} />
                </div>
              </div>
              <button className="btn btn-primary mt-3" type="submit" disabled={isSubmittingAbstract}>
                {isSubmittingAbstract ? "Submitting abstract..." : "Submit abstract"}
              </button>
            </form>
          )}
        </section>
    </main>
  );
}
