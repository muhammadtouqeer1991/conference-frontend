export function selectAdminScope(items, requestedId, strict = false) {
  if (requestedId && items.some((item) => item.id === requestedId)) return requestedId;
  if (requestedId && strict) return "";
  return items[0]?.id || "";
}
