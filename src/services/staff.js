import { api } from "./api";

function conferencePath(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`;
}

export async function getMyStaffAssignments() {
  const response = await api.get("/staff-assignments/mine");
  return response.data.data;
}

export async function getStaffAssignments(organizationId, conferenceId, includeRevoked = false) {
  const response = await api.get(`${conferencePath(organizationId, conferenceId)}/staff-assignments`, {
    params: { include_revoked: includeRevoked ? 1 : 0 },
  });
  return response.data.data;
}

export async function createStaffAssignment(organizationId, conferenceId, details) {
  const response = await api.post(
    `${conferencePath(organizationId, conferenceId)}/staff-assignments`,
    details,
  );
  return response.data.data;
}

export async function revokeStaffAssignment(organizationId, conferenceId, assignmentId) {
  await api.delete(
    `${conferencePath(organizationId, conferenceId)}/staff-assignments/${encodeURIComponent(assignmentId)}`,
  );
}
