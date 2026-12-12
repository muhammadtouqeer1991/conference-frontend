import { api } from "./api";
import { requestPayload } from "./client-planning-input";

export { eventServices, MAX_CLIENT_BUDGET, budgetRange, participantLabels, briefOptions, requirementsFromForm, moneyToMinor, formatPlanningMoney, localDateInput, requestPayload, quotePayload } from "./client-planning-input";
export { budgetStops, BUDGET_SLIDER_MAX, budgetToPosition, positionToBudget, formatBudgetMoney } from "./client-planning-input";

export async function getEventTypes() {
  return (await api.get("/event-types")).data.data;
}

export async function submitEventRequest(form) {
  return (await api.post("/event-requests", requestPayload(form))).data.data;
}

export async function eventRequestAction(id, action, payload, management = true) {
  return (await api.post(`${management ? "/admin" : ""}/event-requests/${encodeURIComponent(id)}/${action}`, payload)).data.data;
}

export async function deleteEventQuote(requestId, quoteId) {
  return (await api.delete(`/admin/event-requests/${encodeURIComponent(requestId)}/quotes/${encodeURIComponent(quoteId)}`)).data.data;
}

export async function deleteEventRequest(requestId) {
  return (await api.delete(`/admin/event-requests/${encodeURIComponent(requestId)}`)).data;
}
