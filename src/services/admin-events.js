import { api } from "./api";

export function teamPath(teamId) {
  return `/organizations/${encodeURIComponent(teamId)}`;
}

export function eventPath(teamId, eventId) {
  return `${teamPath(teamId)}/conferences/${encodeURIComponent(eventId)}`;
}

export async function getAllRecords(path) {
  const records = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await api.get(path, { params: { page, per_page: 100 } });
    records.push(...response.data.data);
    lastPage = response.data.meta?.last_page ?? response.data.last_page ?? 1;
    page += 1;
  } while (page <= lastPage);
  return records;
}

export async function saveRecord(path, id, data) {
  const response = id
    ? await api.put(`${path}/${encodeURIComponent(id)}`, data)
    : await api.post(path, data);
  return response.data.data;
}

export async function archiveRecord(path, id) {
  await api.delete(`${path}/${encodeURIComponent(id)}`);
}

export async function recordInvoiceTransaction(teamId, eventId, invoice, kind, data) {
  const response = await api.post(`${eventPath(teamId, eventId)}/invoices/${encodeURIComponent(invoice.id)}/${kind}`, {
    ...data, amount_minor: invoice.total_minor, currency: invoice.currency,
  });
  return response.data.data;
}
