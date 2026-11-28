import { api } from "./api";

function conferencePath(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`;
}

export async function getPublicHotels(slug, dates = {}) {
  const response = await api.get(`/conferences/${encodeURIComponent(slug)}/hotels`, { params: dates });
  return response.data.data;
}

export async function submitHotelReservation(slug, details) {
  const response = await api.post(
    `/conferences/${encodeURIComponent(slug)}/hotel-reservations`,
    details,
  );
  return response.data.data;
}

export async function getMyHotelReservations() {
  const response = await api.get("/hotel-reservations/mine");
  return response.data;
}

export async function getHotels(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/hotels`, {
    params: { per_page: 100 },
  });
  return response.data;
}

export async function saveHotel(organizationId, conferenceId, details, hotelId = null) {
  const path = `${conferencePath(organizationId, conferenceId)}/hotels`;
  const response = hotelId
    ? await api.put(`${path}/${encodeURIComponent(hotelId)}`, details)
    : await api.post(path, details);
  return response.data.data;
}

export async function archiveHotel(organizationId, conferenceId, hotelId) {
  await api.delete(
    `${conferencePath(organizationId, conferenceId)}/hotels/${encodeURIComponent(hotelId)}`,
  );
}

export async function saveHotelRoom(organizationId, conferenceId, hotelId, details, roomId = null) {
  const path = `${conferencePath(organizationId, conferenceId)}/hotels/${encodeURIComponent(hotelId)}/rooms`;
  const response = roomId
    ? await api.put(`${path}/${encodeURIComponent(roomId)}`, details)
    : await api.post(path, details);
  return response.data.data;
}

export async function archiveHotelRoom(organizationId, conferenceId, hotelId, roomId) {
  await api.delete(
    `${conferencePath(organizationId, conferenceId)}/hotels/${encodeURIComponent(hotelId)}/rooms/${encodeURIComponent(roomId)}`,
  );
}

export async function getHotelReservations(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/hotel-reservations`, {
    params: { per_page: 100 },
  });
  return response.data;
}

export async function decideHotelReservation(organizationId, conferenceId, reservationId, decision, decisionNotes = null) {
  const response = await api.post(
    `${conferencePath(organizationId, conferenceId)}/hotel-reservations/${encodeURIComponent(reservationId)}/decision`,
    { decision, decision_notes: decisionNotes },
  );
  return response.data.data;
}
