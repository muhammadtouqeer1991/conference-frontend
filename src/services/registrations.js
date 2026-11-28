import { api } from "./api";

function organizationPath(organizationId) {
  return `/organizations/${encodeURIComponent(organizationId)}`;
}

export async function submitRegistration(conferenceSlug, details) {
  const response = await api.post(
    `/conferences/${encodeURIComponent(conferenceSlug)}/registrations`,
    details,
  );
  return response.data.data;
}

export async function getMyRegistrations(page = 1) {
  const response = await api.get("/registrations/mine", { params: { page } });
  return response.data;
}

export async function getMyPasses(page = 1) {
  const response = await api.get("/passes/mine", { params: { page } });
  return response.data;
}

export async function getConferencePass(passId) {
  const response = await api.get(`/passes/${encodeURIComponent(passId)}`);
  return response.data.data;
}

export async function cancelRegistration(registrationId) {
  const response = await api.post(
    `/registrations/${encodeURIComponent(registrationId)}/cancel`,
  );
  return response.data.data;
}

export async function getConferenceRegistrations(organizationId, conferenceId, filters = {}) {
  const response = await api.get(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/registrations`,
    { params: filters },
  );
  return response.data;
}

export async function approveRegistration(organizationId, conferenceId, registrationId, notes = "") {
  const response = await api.post(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/registrations/${encodeURIComponent(registrationId)}/approve`,
    { decision_notes: notes || null },
  );
  return response.data.data;
}

export async function rejectRegistration(organizationId, conferenceId, registrationId, notes) {
  const response = await api.post(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/registrations/${encodeURIComponent(registrationId)}/reject`,
    { decision_notes: notes },
  );
  return response.data.data;
}

export async function checkInConferencePass(organizationId, conferenceId, details) {
  const response = await api.post(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/attendance/check-in`,
    details,
  );
  return response.data.data;
}
