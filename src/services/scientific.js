import { api } from "./api";
import { getAllRecords, eventPath } from "./admin-events";

export function getMySpeakerApplications() {
  return getAllRecords("/speaker-applications/mine");
}

export function getMyScientificDocuments() {
  return getAllRecords("/scientific-documents/mine");
}

export async function getManagedSpeakerSchedule() {
  return (await api.get("/speaker-schedule/mine")).data.data;
}

export async function uploadManagedSpeakerPresentation(speakerId, sessionId, file) {
  const data = new FormData();
  data.append("file", file);
  data.append("session_id", sessionId);
  return (await api.post(`/speaker-profiles/${encodeURIComponent(speakerId)}/sessions/${encodeURIComponent(sessionId)}/presentation`, data)).data.data;
}

export function getSpeakerApplications(teamId, eventId) {
  return getAllRecords(`${eventPath(teamId, eventId)}/speaker-applications`);
}

export function getPresentations(teamId, eventId) {
  return getAllRecords(`${eventPath(teamId, eventId)}/presentations`);
}

export async function applyAsSpeaker(slug, details) {
  return (await api.post(`/conferences/${encodeURIComponent(slug)}/speaker-applications`, details)).data.data;
}

export async function decideSpeaker(teamId, eventId, id, details) {
  return (await api.post(`${eventPath(teamId, eventId)}/speaker-applications/${encodeURIComponent(id)}/decision`, details)).data.data;
}

export async function createSpeakerAccount(teamId, eventId, details) {
  return (await api.post(`${eventPath(teamId, eventId)}/speaker-accounts`, details)).data;
}

export async function uploadScientificFile(path, file, sessionId) {
  const data = new FormData();
  data.append("file", file);
  if (sessionId) data.append("session_id", sessionId);
  return (await api.post(path, data)).data.data;
}

export async function downloadScientificDocument(document) {
  let response;
  try {
    response = await api.get(document.download_path, { responseType: "blob" });
  } catch (error) {
    if (error.response?.data instanceof Blob && error.response.data.type.includes("json")) {
      error.response.data = JSON.parse(await error.response.data.text());
    }
    throw error;
  }
  const url = URL.createObjectURL(response.data);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = document.original_name;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
