import { api } from "./api";

function path(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/communications`;
}

export async function getEventBroadcasts(organizationId, conferenceId) {
  return (await api.get(path(organizationId, conferenceId))).data.data;
}

export async function sendEventBroadcast(organizationId, conferenceId, values) {
  return (await api.post(path(organizationId, conferenceId), values)).data.data;
}
