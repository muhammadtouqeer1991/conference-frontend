import test from "node:test";
import assert from "node:assert/strict";
import { corporateWorkbookError } from "./corporate-import-input.js";

test("corporate workbook input accepts exact limit and rejects unsupported or empty files", () => {
  assert.equal(corporateWorkbookError({ name: "delegates.XLSX", size: 2097152 }), "");
  for (const file of [null, { name: "delegates.xlsx", size: 0 }, { name: "delegates.xlsx", size: 2097153 },
    { name: "delegates.csv", size: 30 }, { name: "delegates.xlsm", size: 30 }]) assert.notEqual(corporateWorkbookError(file), "");
});
