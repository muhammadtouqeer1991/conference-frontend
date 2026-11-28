import test from "node:test";
import assert from "node:assert/strict";
import { publicationPayload } from "./publication-input.js";

test("publication selections are type-specific confirmed bounded and distinct", () => {
  const form = { kind: "abstract_book", title: " Clinical book ", abstract_ids: ["abstract"], session_ids: ["stale"], confirmed: true };
  assert.deepEqual(publicationPayload(form), { kind: "abstract_book", title: "Clinical book", abstract_ids: ["abstract"], session_ids: [], confirmed: true });
  assert.deepEqual(publicationPayload({ ...form, kind: "program_book" }).abstract_ids, []);
  assert.equal(publicationPayload({ ...form, kind: "proceedings" }).session_ids[0], "stale");
  for (const change of [{ title: " " }, { kind: "other" }, { confirmed: false }, { abstract_ids: [] },
    { abstract_ids: ["a", "a"] }, { abstract_ids: Array.from({ length: 501 }, (_, i) => `${i}`) }]) {
    assert.throws(() => publicationPayload({ ...form, ...change }));
  }
  assert.throws(() => publicationPayload({ ...form, kind: "proceedings", session_ids: [] }));
  const exactLimit = Array.from({ length: 500 }, (_, i) => `${i}`);
  const both = publicationPayload({ ...form, kind: "proceedings", abstract_ids: exactLimit, session_ids: exactLimit });
  assert.equal(both.abstract_ids.length, 500);
  assert.equal(both.session_ids.length, 500);
  assert.throws(() => publicationPayload({ ...form, kind: "program_book", session_ids: [...exactLimit, "500"] }));
});
