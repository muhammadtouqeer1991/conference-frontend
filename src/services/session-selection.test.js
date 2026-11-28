import test from "node:test";
import assert from "node:assert/strict";
import { selectSession } from "./session-selection.js";

test("session assignments never silently switch to another session", () => {
  const sessions = [{ id: "first" }, { id: "assigned" }];
  assert.deepEqual(selectSession(sessions, "assigned", "", false), { id: "assigned", unavailable: false });
  assert.deepEqual(selectSession(sessions, "missing", "", false), { id: "", unavailable: true });
  assert.deepEqual(selectSession(sessions, null, "", false), { id: "first", unavailable: false });
  assert.deepEqual(selectSession(sessions, "assigned", "first", true), { id: "first", unavailable: false });
  assert.deepEqual(selectSession(sessions, "assigned", "removed", true), { id: "", unavailable: true });
  assert.deepEqual(selectSession(sessions, "missing", "", true), { id: "", unavailable: true });
});
