import test from "node:test";
import assert from "node:assert/strict";
import { selectAdminScope } from "./admin-scope-selection.js";

test("strict links never silently select a different team or event", () => {
  const items = [{ id: "first" }, { id: "requested" }];
  assert.equal(selectAdminScope(items, "requested", true), "requested");
  assert.equal(selectAdminScope(items, "missing", true), "");
  assert.equal(selectAdminScope(items, "", true), "first");
  assert.equal(selectAdminScope(items, "missing"), "first");
});
