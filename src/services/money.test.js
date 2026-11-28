import test from "node:test";
import assert from "node:assert/strict";
import { formatMinorMoney } from "./money.js";

test("registration and company money displays preserve exact hundredths regardless of currency defaults", () => {
  assert.equal(formatMinorMoney(375123, "PKR", "en-US"), "PKR\u00a03,751.23");
  assert.equal(formatMinorMoney(125123, "PKR", "en-US"), "PKR\u00a01,251.23");
  assert.equal(formatMinorMoney(0, "PKR", "en-US"), "PKR\u00a00.00");
  assert.equal(formatMinorMoney(250000, "USD", "en-US"), "$2,500.00");
});
