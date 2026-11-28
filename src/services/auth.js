import { api, initializeCsrfCookie } from "./api";

export async function signIn(credentials) {
  await initializeCsrfCookie();
  const response = await api.post("/auth/login", credentials);
  window.dispatchEvent(new CustomEvent("event-auth-changed", { detail: { user: response.data.two_factor_required ? null : response.data.data } }));
  return response.data;
}

export async function verifyTwoFactor(code) {
  const response = await api.post("/auth/two-factor/verify", { code });
  window.dispatchEvent(new CustomEvent("event-auth-changed", { detail: { user: response.data.data } }));
  return response.data.data;
}

export async function register(details) {
  await initializeCsrfCookie();
  const response = await api.post("/auth/register", details);
  return response.data.data;
}

export async function signOut() {
  await initializeCsrfCookie();
  const response = await api.post("/auth/logout");
  window.dispatchEvent(new CustomEvent("event-auth-changed", { detail: { user: null } }));
  return response;
}

export async function getCurrentUser() {
  const response = await api.get("/auth/me");
  return response.data.data;
}

export function getApiError(error) {
  const errors = error.response?.data?.errors;
  const firstValidationError = errors && Object.values(errors).flat()[0];

  return firstValidationError
    || error.response?.data?.message
    || "Unable to reach the service. Check your connection and try again.";
}
