import { api } from "./api";

function organizationPath(organizationId) {
  return `/organizations/${encodeURIComponent(organizationId)}`;
}

export async function getTenantContext() {
  const response = await api.get("/tenant-context");
  return response.data.data;
}

export async function getOrganizations() {
  const organizations = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await api.get("/organizations/mine", { params: { page } });
    organizations.push(...response.data.data);
    lastPage = response.data.meta?.last_page || 1;
    page += 1;
  } while (page <= lastPage);
  return organizations;
}

export async function createOrganization(details) {
  const response = await api.post("/organizations", details);
  return response.data.data;
}

export async function updateOrganization(id, details) {
  return (await api.put(`/organizations/${encodeURIComponent(id)}`, details)).data.data;
}

export async function deleteOrganization(id) {
  await api.delete(`/organizations/${encodeURIComponent(id)}`);
}

export async function getOrganizationOverview(organizationId) {
  const response = await api.get(`/organizations/${encodeURIComponent(organizationId)}/overview`);
  return response.data.data;
}

export async function getConferences(organizationId, filters = {}) {
  const response = await api.get(`${organizationPath(organizationId)}/conferences`, {
    params: filters,
  });
  return response.data;
}

export async function getConference(organizationId, conferenceId) {
  const response = await api.get(`${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`);
  return response.data.data;
}

export async function getPublicConferences(filters = {}) {
  const response = await api.get("/conferences", { params: filters });
  return response.data;
}

export async function getPublicConference(slug) {
  const response = await api.get(`/conferences/${encodeURIComponent(slug)}`);
  return response.data.data;
}

export async function getPublicDelegateCategories(slug) {
  const response = await api.get(
    `/conferences/${encodeURIComponent(slug)}/delegate-categories`,
  );
  return response.data.data;
}

export async function getConferenceOptions(organizationId) {
  const base = organizationPath(organizationId);
  const [categories, venues] = await Promise.all([
    api.get(`${base}/conference-categories`),
    api.get(`${base}/venues`),
  ]);

  return {
    categories: categories.data.data,
    venues: venues.data.data,
  };
}

export async function createConference(organizationId, details) {
  const response = await api.post(`${organizationPath(organizationId)}/conferences`, details);
  return response.data.data;
}

export async function updateConference(organizationId, conferenceId, changes) {
  const response = await api.put(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`,
    changes,
  );
  return response.data.data;
}

export async function archiveConference(organizationId, conferenceId) {
  await api.delete(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`,
  );
}

export async function createCategory(organizationId, details) {
  const response = await api.post(
    `${organizationPath(organizationId)}/conference-categories`,
    details,
  );
  return response.data.data;
}

export async function getConferenceDelegateCategories(organizationId, conferenceId) {
  const response = await api.get(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/delegate-categories`,
  );
  return response.data;
}

export async function createDelegateCategory(organizationId, conferenceId, details) {
  const response = await api.post(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/delegate-categories`,
    details,
  );
  return response.data.data;
}

export async function updateDelegateCategory(organizationId, conferenceId, categoryId, changes) {
  const response = await api.put(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/delegate-categories/${encodeURIComponent(categoryId)}`,
    changes,
  );
  return response.data.data;
}

export async function archiveDelegateCategory(organizationId, conferenceId, categoryId) {
  await api.delete(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/delegate-categories/${encodeURIComponent(categoryId)}`,
  );
}

export async function createVenue(organizationId, details) {
  const response = await api.post(`${organizationPath(organizationId)}/venues`, details);
  return response.data.data;
}
