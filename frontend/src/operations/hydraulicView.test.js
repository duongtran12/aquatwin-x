import test from "node:test";
import assert from "node:assert/strict";
import { legs, supplyMinutes, sceneLayout } from "./hydraulicView.js";
const link = { id: "p257", source: "n350", target: "n351", diameter: 0.15 };
test("split leak has signed inflows on either side, at the chosen position", () => {
  const parts = legs(link, { flow_m3_s: { p257: 0.002, p257_LEAK_SEGMENT: -0.001 } }, 0.33);
  assert.deepEqual(
    parts.map((p) => [p.from, p.to, p.direction]),
    [
      [0, 0.33, 1],
      [0.33, 1, -1],
    ],
  );
  assert.ok(parts[0].velocity > parts[1].velocity);
});
test("closed, stagnant, and absent observations stop motion and retain distinct states", () => {
  const data = [{ flow_m3_s: { p257: 1 }, closed: ["p257"] }, { flow_m3_s: { p257: 0 } }, {}];
  assert.deepEqual(
    data.map((frame) => legs(link, frame)[0]).map((p) => [p.closed, p.q, p.direction]),
    [
      [true, 1, 0],
      [false, 0, 0],
      [false, null, 0],
    ],
  );
});
test("node outage minutes exclude low pressure periods and monitoring points", () => {
  const summary = {
    intervals: {
      n159: [
        { start: 6000, end: 7200, status: "weak" },
        { start: 7200, end: 14400, status: "out" },
      ],
    },
  };
  assert.equal(supplyMinutes(summary, "n159"), 120);
  assert.equal(supplyMinutes(summary, "n347"), 0);
});
test("a missing mapped pipe forces the full network view", () => {
  assert.equal(sceneLayout({ links: [] }, { pipe_id: "p123" }, {}, {}), null);
});
