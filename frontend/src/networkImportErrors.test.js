import assert from "node:assert/strict";
import { test } from "node:test";
import { describeNetworkImportError } from "./networkImportErrors.js";

test("INP import errors identify a missing section and disconnected nodes in Vietnamese", () => {
  assert.match(describeNetworkImportError("INP is missing [TIMES]. Add this EPANET section and upload again.", "vi"), /thiếu mục \[TIMES\]/);
  assert.match(describeNetworkImportError("Junctions are not connected to a reservoir or tank: J7, J9.", "vi"), /J7, J9/);
});

test("INP import errors remain in English when English is selected", () => {
  const message = "INP [OPTIONS] must declare a supported UNITS value (for example LPS or GPM).";
  assert.equal(describeNetworkImportError(message, "en"), message);
});
