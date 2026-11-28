export function hasTeamPermission(user, teamId, permission) {
  return Boolean(user?.roles?.includes("super-admin")
    || user?.permissions?.includes(permission)
    || user?.organizations?.some((team) => team.id === teamId && team.permissions?.includes(permission)));
}

export function canAccessEventTeam(user, team, permission) {
  return Boolean(team && (user?.roles?.includes("super-admin")
    || (user?.organizations?.some((membership) => membership.id === team.id)
      && hasTeamPermission(user, team.id, permission))));
}
