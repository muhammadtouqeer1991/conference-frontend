import test from "node:test";
import assert from "node:assert/strict";
import { scientificFileError, MAX_SCIENTIFIC_FILE_BYTES } from "./scientific-file-input.js";

test("scientific upload accepts exact 10 MiB limit and rejects one byte above it", () => {
  assert.equal(scientificFileError({ name: "paper.PDF", type: "application/pdf", size: MAX_SCIENTIFIC_FILE_BYTES }), "");
  assert.match(scientificFileError({ name: "paper.pdf", type: "application/pdf", size: MAX_SCIENTIFIC_FILE_BYTES + 1 }), /10 MB/);
});

test("scientific upload requires a nonempty PDF and does not trust a renamed extension", () => {
  assert.match(scientificFileError(null), /Choose/);
  assert.match(scientificFileError({ name: "slides.pptx", type: "", size: 100 }), /Only PDF/);
  assert.match(scientificFileError({ name: "renamed.pdf", type: "text/html", size: 100 }), /Only PDF/);
  assert.match(scientificFileError({ name: "paper.pdf", type: "application/pdf", size: 0 }), /empty/);
  assert.equal(scientificFileError({ name: "paper.pdf", type: "", size: 100 }), "");
});
