import axios from "axios";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const backendOrigin = new URL(apiUrl).origin;

export const api = axios.create({
  baseURL: apiUrl.replace(/\/+$/, ""),
  headers: { Accept: "application/json" },
  withCredentials: false,
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    config.headers["X-Tenant-Host"] = window.location.host;
  }
  const token = typeof window !== "undefined"
    ? window.localStorage.getItem("event_access_token")
    : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export async function initializeCsrfCookie() {
  await axios.get(`${backendOrigin}/sanctum/csrf-cookie`, {
    withCredentials: true,
    withXSRFToken: true,
    headers: { Accept: "application/json" },
  });
}
