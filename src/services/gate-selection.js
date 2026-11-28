export function selectRequestedGate(gates, configured, requestedGate) {
  if (!requestedGate) return { gate: "", error: "" };
  if (!configured) return { gate: requestedGate, error: "" };
  const gate = gates.find((item) => item.name === requestedGate);
  if (!gate) return { gate: "", error: "The requested gate is unavailable. Select an open gate or return to your duties." };
  if (!gate.is_active) return { gate: gate.name, error: "The requested gate is closed. Contact the organizing team before scanning." };
  return { gate: gate.name, error: "" };
}
