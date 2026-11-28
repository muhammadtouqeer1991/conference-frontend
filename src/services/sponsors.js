import { api } from "./api";

function conferencePath(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`;
}

export async function getPublicSponsorPackages(slug) {
  const response = await api.get(`/conferences/${encodeURIComponent(slug)}/sponsor-packages`);
  return response.data.data;
}

export async function submitSponsorBooking(slug, details) {
  const response = await api.post(
    `/conferences/${encodeURIComponent(slug)}/sponsor-bookings`,
    details,
  );
  return response.data.data;
}

export async function getMySponsorBookings() {
  const response = await api.get("/sponsor-bookings/mine");
  return response.data;
}

export async function getSponsorPackages(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/sponsor-packages`, {
    params: { per_page: 100 },
  });
  return response.data;
}

export async function saveSponsorPackage(organizationId, conferenceId, details, packageId = null) {
  const path = `${conferencePath(organizationId, conferenceId)}/sponsor-packages`;
  const response = packageId
    ? await api.put(`${path}/${encodeURIComponent(packageId)}`, details)
    : await api.post(path, details);
  return response.data.data;
}

export async function archiveSponsorPackage(organizationId, conferenceId, packageId) {
  await api.delete(
    `${conferencePath(organizationId, conferenceId)}/sponsor-packages/${encodeURIComponent(packageId)}`,
  );
}

export async function getSponsorBookings(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/sponsor-bookings`, {
    params: { per_page: 100 },
  });
  return response.data;
}

export async function decideSponsorBooking(organizationId, conferenceId, bookingId, decision, decisionNotes = null) {
  const response = await api.post(
    `${conferencePath(organizationId, conferenceId)}/sponsor-bookings/${encodeURIComponent(bookingId)}/decision`,
    { decision, decision_notes: decisionNotes },
  );
  return response.data.data;
}
