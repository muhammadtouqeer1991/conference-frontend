import { selectAdminScope } from "./admin-scope-selection.js";

export function selectSession(sessions, requested, current, initialized) {
  const wanted = initialized ? current : requested;
  const selected = initialized && !wanted ? "" : selectAdminScope(sessions, wanted, true);
  return {
    id: selected,
    unavailable: Boolean((wanted || (initialized && requested && !current)) && !selected),
  };
}
