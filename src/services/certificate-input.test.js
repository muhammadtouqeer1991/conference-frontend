import test from "node:test";
import assert from "node:assert/strict";
import { creditHundredths, formatCredits } from "./certificate-input.js";

test("credit decimals preserve hundredths and exact bounds", () => {
  assert.equal(creditHundredths("0.01"), 1);
  assert.equal(creditHundredths("7.25"), 725);
  assert.equal(creditHundredths("1000"), 100000);
  for (const value of ["0", "0.0", "0.00"]) assert.equal(creditHundredths(value), 0);
  assert.equal(formatCredits(725), "7.25");
  assert.equal(formatCredits(750), "7.5");
  assert.equal(formatCredits(800), "8");
  for (const value of ["", "-1", "7.255", "1000.01", "NaN", "1e2"]) assert.throws(() => creditHundredths(value));
});
