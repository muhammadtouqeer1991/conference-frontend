export const allocationTiers = { premium: "Premium", platinum: "Platinum", gold: "Gold", silver: "Silver", exhibitor: "General exhibitor" };

export function floorPayload(form) {
  const width = Number(form.width_cm), height = Number(form.height_cm);
  if (!form.name.trim() || !form.location.trim()) throw new Error("Enter a floor name and location.");
  if (![width, height].every((value) => Number.isInteger(value) && value >= 100 && value <= 100000)) throw new Error("Floor dimensions must be whole centimetres from 100 to 100,000.");
  return { ...form, name: form.name.trim(), location: form.location.trim(), width_cm: width, height_cm: height };
}

export function boothPayload(form, plan, editingId = null) {
  if (!plan || !form.number.trim() || !form.exhibition_stall_id) throw new Error("Choose a floor, booth number and stall booking option.");
  const data = { ...form, number: form.number.trim() };
  for (const field of ["x_cm", "y_cm", "width_cm", "height_cm", "location_priority"]) {
    const value = Number(form[field]);
    const min = field === "location_priority" ? 1 : field.includes("width") || field.includes("height") ? 50 : 0;
    if (String(form[field]).trim() === "" || !Number.isInteger(value) || value < min || value > (field === "location_priority" ? 1000000 : 100000)) throw new Error("Enter valid whole-centimetre booth coordinates/dimensions and a positive location priority.");
    data[field] = value;
  }
  if (!Object.hasOwn(allocationTiers, data.minimum_tier)) throw new Error("Choose a supported minimum sponsor tier.");
  if (data.x_cm + data.width_cm > plan.width_cm || data.y_cm + data.height_cm > plan.height_cm) throw new Error("The booth must fit within the selected floor.");
  if (plan.booths.some((row) => row.id !== editingId && data.x_cm < row.x_cm + row.width_cm && data.x_cm + data.width_cm > row.x_cm
    && data.y_cm < row.y_cm + row.height_cm && data.y_cm + data.height_cm > row.y_cm)) throw new Error("Booths cannot overlap; touching edges are allowed.");
  return data;
}
