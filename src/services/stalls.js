import { api } from "./api";

function conferencePath(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`;
}

export async function getPublicStalls(slug) {
  const response = await api.get(`/conferences/${encodeURIComponent(slug)}/stalls`);
  return response.data.data;
}

export async function submitStallBooking(slug, details) {
  const response = await api.post(
    `/conferences/${encodeURIComponent(slug)}/stall-bookings`,
    details,
  );
  return response.data.data;
}

export async function getMyStallBookings() {
  const response = await api.get("/stall-bookings/mine");
  return response.data;
}

export async function getStalls(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/stalls`, {
    params: { per_page: 100 },
  });
  return response.data;
}

export async function saveStall(organizationId, conferenceId, details, stallId = null) {
  const path = `${conferencePath(organizationId, conferenceId)}/stalls`;
  const response = stallId
    ? await api.put(`${path}/${encodeURIComponent(stallId)}`, details)
    : await api.post(path, details);
  return response.data.data;
}

export async function archiveStall(organizationId, conferenceId, stallId) {
  await api.delete(
    `${conferencePath(organizationId, conferenceId)}/stalls/${encodeURIComponent(stallId)}`,
  );
}

export async function getStallBookings(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/stall-bookings`, {
    params: { per_page: 100 },
  });
  return response.data;
}

export async function decideStallBooking(organizationId, conferenceId, bookingId, decision, decisionNotes = null) {
  const response = await api.post(
    `${conferencePath(organizationId, conferenceId)}/stall-bookings/${encodeURIComponent(bookingId)}/decision`,
    { decision, decision_notes: decisionNotes },
  );
  return response.data.data;
}
