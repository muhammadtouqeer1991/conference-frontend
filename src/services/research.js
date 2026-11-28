import { api } from "./api";
import { getAllRecords } from "./admin-events";

function organizationPath(organizationId) {
  return `/organizations/${encodeURIComponent(organizationId)}`;
}

export async function submitAbstract(conferenceSlug, details) {
  const response = await api.post(
    `/conferences/${encodeURIComponent(conferenceSlug)}/abstract-submissions`,
    details,
  );
  return response.data.data;
}

export async function getMyAbstracts() {
  return { data: await getAllRecords("/abstract-submissions/mine") };
}

export async function getMyAbstractReviewAssignments() {
  return { data: await getAllRecords("/abstract-reviews/mine") };
}

export async function submitAbstractReview(reviewId, details) {
  const response = await api.post(
    `/abstract-reviews/${encodeURIComponent(reviewId)}/submit`,
    details,
  );
  return response.data.data;
}

export async function getAbstractReviewers(organizationId) {
  const response = await api.get(`${organizationPath(organizationId)}/abstract-reviewers`);
  return response.data.data;
}

export async function getConferenceAbstracts(organizationId, conferenceId, filters = {}) {
  const response = await api.get(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/abstract-submissions`,
    { params: filters },
  );
  return response.data;
}

export async function assignAbstractReviewer(organizationId, conferenceId, abstractId, reviewerId) {
  const response = await api.post(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/abstract-submissions/${encodeURIComponent(abstractId)}/reviewers`,
    { reviewer_id: reviewerId },
  );
  return response.data.data;
}

export async function decideAbstract(organizationId, conferenceId, abstractId, decision, decisionNotes = null) {
  const response = await api.post(
    `${organizationPath(organizationId)}/conferences/${encodeURIComponent(conferenceId)}/abstract-submissions/${encodeURIComponent(abstractId)}/decision`,
    { decision, decision_notes: decisionNotes },
  );
  return response.data.data;
}
