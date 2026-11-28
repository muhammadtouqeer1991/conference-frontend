import { api } from "./api";
import { getAllRecords } from "./admin-events";

function conferencePath(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`;
}

export async function getPublicProgram(slug) {
  return getAllRecords(`/conferences/${encodeURIComponent(slug)}/program`);
}

export async function getProgramSessions(organizationId, conferenceId) {
  return { data: await getAllRecords(`${conferencePath(organizationId, conferenceId)}/program`) };
}

export async function getProgramTracks(organizationId, conferenceId) {
  return (await api.get(`${conferencePath(organizationId, conferenceId)}/tracks`)).data.data;
}

export async function createProgramSession(organizationId, conferenceId, details) {
  const response = await api.post(`${conferencePath(organizationId, conferenceId)}/program`, details);
  return response.data.data;
}

export async function updateProgramSession(organizationId, conferenceId, sessionId, changes) {
  const response = await api.put(
    `${conferencePath(organizationId, conferenceId)}/program/${encodeURIComponent(sessionId)}`,
    changes,
  );
  return response.data.data;
}

export async function archiveProgramSession(organizationId, conferenceId, sessionId) {
  await api.delete(`${conferencePath(organizationId, conferenceId)}/program/${encodeURIComponent(sessionId)}`);
}

export async function getConferenceSpeakers(organizationId, conferenceId) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/speakers`, {
    params: { per_page: 100 },
  });
  return response.data.data;
}

export async function createConferenceSpeaker(organizationId, conferenceId, details) {
  const response = await api.post(`${conferencePath(organizationId, conferenceId)}/speakers`, details);
  return response.data.data;
}

export async function updateConferenceSpeaker(organizationId, conferenceId, speakerId, changes) {
  const response = await api.put(
    `${conferencePath(organizationId, conferenceId)}/speakers/${encodeURIComponent(speakerId)}`,
    changes,
  );
  return response.data.data;
}

export async function archiveConferenceSpeaker(organizationId, conferenceId, speakerId) {
  await api.delete(`${conferencePath(organizationId, conferenceId)}/speakers/${encodeURIComponent(speakerId)}`);
}
