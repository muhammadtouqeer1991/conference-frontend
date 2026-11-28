import { api } from "./api";

const accessTokenKey = "event_access_token";

function storeAccessToken(result) {
  if (result.access_token) {
    window.localStorage.setItem(accessTokenKey, result.access_token);
  }
}

function clearAccessToken() {
  window.localStorage.removeItem(accessTokenKey);
}

export async function signIn(credentials) {
  const response = await api.post("/auth/login", credentials);
  storeAccessToken(response.data);
  window.dispatchEvent(new CustomEvent("event-auth-changed", { detail: { user: response.data.two_factor_required ? null : response.data.data } }));
  return response.data;
}

export async function verifyTwoFactor(code) {
  const response = await api.post("/auth/two-factor/verify", { code });
  storeAccessToken(response.data);
  window.dispatchEvent(new CustomEvent("event-auth-changed", { detail: { user: response.data.data } }));
  return response.data.data;
}

export async function register(details) {
  const response = await api.post("/auth/register", details);
  storeAccessToken(response.data);
  return response.data.data;
}

export async function signOut() {
  const response = await api.post("/auth/logout");
  clearAccessToken();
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
