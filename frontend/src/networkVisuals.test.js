import assert from "node:assert/strict";
import test from "node:test";

import { linkVisual, stepLookup, valveLinkId } from "./networkVisuals.js";

test("signed WNTR flow controls arrow direction, thickness and closed state", () => {
  assert.equal(linkVisual(0.02, 1, 0.02).targetArrow, "triangle");
  assert.equal(linkVisual(-0.01, 1, 0.02).sourceArrow, "triangle");
  assert.ok(linkVisual(0.02, 1, 0.02).width > linkVisual(0.002, 1, 0.02).width);
  assert.equal(linkVisual(0.02, 0, 0.02).targetArrow, "none");
  assert.equal(linkVisual(0.02, 0, 0.02).closed, true);
});

test("snapshot lookup and split-pipe valve mapping use actual result IDs", () => {
  const lookup = stepLookup({ nodes: [{ id: "J1", state_pressure: 22 }], links: [{ id: "P3", flowrate: -0.01 }] });
  assert.equal(lookup.nodes.get("J1").state_pressure, 22);
  assert.equal(lookup.maximumFlowrate, 0.01);
  assert.equal(valveLinkId({ link_id: "P3", endpoint: "end" }, { links: [{ id: "P3_LEAK_SEGMENT" }] }, "P3"), "P3_LEAK_SEGMENT");
});

test("end valves follow the last split segment on each failed pipe", () => {
  const elements = { links: [
    { id: "P3", source: "J2", target: "N1", type: "pipe" },
    { id: "SEG_1", source: "N1", target: "N2", type: "pipe" },
    { id: "SEG_2", source: "N2", target: "J3", type: "pipe" },
    { id: "P4", source: "J3", target: "N3", type: "pipe" },
    { id: "SEG_3", source: "N3", target: "J4", type: "pipe" },
  ] };
  const points = [
    { leak_id: "A", pipe_id: "P3", position_percent: 25 },
    { leak_id: "B", pipe_id: "P3", position_percent: 75 },
    { leak_id: "C", pipe_id: "P4", position_percent: 50 },
  ];
  const nodes = { A: "N1", B: "N2", C: "N3" };
  assert.equal(valveLinkId({ link_id: "P3", endpoint: "end" }, elements, "P3", points, nodes), "SEG_2");
  assert.equal(valveLinkId({ link_id: "P4", endpoint: "end" }, elements, "P3", points, nodes), "SEG_3");
  assert.equal(valveLinkId({ link_id: "P3", endpoint: "start" }, elements, "P3", points, nodes), "P3");
});
