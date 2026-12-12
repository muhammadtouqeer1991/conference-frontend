import { api } from "./api";

export async function getEmailQueue(organizationId = "") {
  return (await api.get("/email-queue", { params: { organization_id: organizationId || undefined } })).data;
}

export async function getEmailRecipients(organizationId = "") {
  return (await api.get("/email-queue/recipients", { params: { organization_id: organizationId || undefined } })).data;
}

export async function queueEmail(details) {
  return (await api.post("/email-queue", details)).data.data;
}

export async function retryQueuedEmail(id) {
  return (await api.post(`/email-queue/${encodeURIComponent(id)}/retry`)).data.data;
}

export async function runEmailQueueNow(organizationId = "") {
  return (await api.post("/email-queue/run-now", { organization_id: organizationId || null })).data.data;
}
