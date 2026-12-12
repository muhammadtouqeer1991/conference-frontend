export function isSpeakerOnly(user) {
  const roles = [...new Set([...(user?.roles || []), ...(user?.organizations || []).map((organization) => organization.role).filter(Boolean)])];
  return roles.includes("speaker")
    && !roles.some((role) => ["super-admin", "conference-organizer", "sponsor-exhibitor", "staff-volunteer"].includes(role))
    && !(user?.permissions?.some((permission) => ["conferences.manage", "organizations.manage"].includes(permission)));
}

export function signInDestination(redirectTo, user) {
  if (isSpeakerOnly(user)) return "/my-speaker-applications";
  if (user?.organizations?.some((organization) => organization.role === "doctor-delegate")) return "/admin";
  if (!redirectTo?.startsWith("/") || redirectTo.startsWith("//")) return "/admin";
  const pathname = redirectTo.split(/[?#]/)[0];
  return pathname === "/event-requests" ? "/admin" : redirectTo;
}
