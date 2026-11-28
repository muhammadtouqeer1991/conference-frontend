import { api } from "./api";

export async function getAccessOptions() {
  return (await api.get("/admin/access")).data.data;
}

export async function getAccessUsers(search = "", page = 1) {
  return (await api.get("/admin/access/users", { params: { search, page } })).data;
}

export async function saveAccessRole(id, details) {
  const response = id ? await api.put(`/admin/access/roles/${encodeURIComponent(id)}`, details) : await api.post("/admin/access/roles", details);
  return response.data.data;
}

export async function saveUserAccess(id, details) {
  return (await api.put(`/admin/access/users/${encodeURIComponent(id)}`, details)).data;
}
