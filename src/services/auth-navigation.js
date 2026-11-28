export function signInDestination(redirectTo) {
  if (!redirectTo?.startsWith("/") || redirectTo.startsWith("//")) return "/admin";
  const pathname = redirectTo.split(/[?#]/)[0];
  return pathname === "/event-requests" ? "/admin" : redirectTo;
}
