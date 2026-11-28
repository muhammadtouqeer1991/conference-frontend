import axios from "axios";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const backendOrigin = new URL(apiUrl).origin;

export const api = axios.create({
  baseURL: apiUrl.replace(/\/+$/, ""),
  headers: { Accept: "application/json" },
  withCredentials: true,
  withXSRFToken: true,
});

function readCookie(name) {
  const prefix = `${encodeURIComponent(name)}=`;
  const cookie = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

api.interceptors.request.use((config) => {
  if (config.withCredentials !== false) {
    const xsrfToken = readCookie("XSRF-TOKEN");
    if (xsrfToken) {
      config.headers["X-XSRF-TOKEN"] = xsrfToken;
    }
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
