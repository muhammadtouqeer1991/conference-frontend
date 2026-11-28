export const publicationKinds = { abstract_book: "Abstract book", program_book: "Program book", proceedings: "Digital proceedings" };

export function publicationPayload(form) {
  if (!publicationKinds[form.kind]) throw new Error("Choose a publication type.");
  if (!form.title.trim() || form.title.trim().length > 200) throw new Error("Enter a publication title up to 200 characters.");
  const abstractIds = form.kind === "program_book" ? [] : form.abstract_ids;
  const sessionIds = form.kind === "abstract_book" ? [] : form.session_ids;
  if ((form.kind !== "program_book" && !abstractIds.length) || (form.kind !== "abstract_book" && !sessionIds.length)) {
    throw new Error("Select entries for each required publication section.");
  }
  for (const ids of [abstractIds, sessionIds]) {
    if (ids.length > 500 || new Set(ids).size !== ids.length) throw new Error("Select up to 500 distinct entries per section.");
  }
  if (!form.confirmed) throw new Error("Confirm the selected publication content.");
  return { kind: form.kind, title: form.title.trim(), abstract_ids: abstractIds, session_ids: sessionIds, confirmed: true };
}
