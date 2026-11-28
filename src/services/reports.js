import { api } from "./api";

export async function getConferenceReport(organizationId, conferenceId) {
  const response = await api.get(
    `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/reports`,
  );
  return response.data.data;
}
