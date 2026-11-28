import { api } from "./api";
import { getPublicConferences } from "./conferences";
import { isGroupRegistrationOpen } from "./registration-group-input";

export async function getGroupRegistrationEvents() {
  const events = [];
  let page = 1;
  let lastPage = 1;
  do {
    const result = await getPublicConferences({ per_page: 50, page });
    events.push(...result.data);
    lastPage = result.meta.last_page;
    page += 1;
  } while (page <= lastPage);
  const now = Date.now();
  return events.filter((event) => isGroupRegistrationOpen(event, now));
}

export async function getOwnedGroups(page = 1) {
  return (await api.get("/registration-groups/mine", { params: { page } })).data;
}

export async function getGroupInvitations(page = 1) {
  return (await api.get("/registration-group-invitations/mine", { params: { page } })).data;
}

export async function createRegistrationGroup(slug, details) {
  return (await api.post(`/conferences/${encodeURIComponent(slug)}/registration-groups`, details)).data.data;
}

export async function inviteGroupMembers(id, emails) {
  return (await api.post(`/registration-groups/${encodeURIComponent(id)}/invitations`, { emails })).data.data;
}

export async function withdrawGroupInvitation(groupId, invitationId) {
  return (await api.post(`/registration-groups/${encodeURIComponent(groupId)}/invitations/${encodeURIComponent(invitationId)}/withdraw`)).data.data;
}

export async function respondToGroupInvitation(id, details) {
  return (await api.post(`/registration-group-invitations/${encodeURIComponent(id)}/respond`, details)).data.data;
}
