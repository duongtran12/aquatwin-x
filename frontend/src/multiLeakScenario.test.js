import assert from "node:assert/strict";
import test from "node:test";
import { buildLeakScenarioPayload, canSimulateNow, validateLeakScenario } from "./multiLeakScenario.js";

const scenario = { durationHour: 24, stepMinutes: 60, detectionHour: 3, closureHour: 4 };
const point = { id: "L1", pipeId: "P3", positionPercent: 50, area: 0.0005, startHour: 2, repairHour: 12 };

test("single point keeps the current simulation contract through the leak list", () => {
  assert.deepEqual(validateLeakScenario([point], scenario, ["P3"]), []);
  assert.equal(canSimulateNow([point]), true);
  assert.deepEqual(buildLeakScenarioPayload([point], scenario).leaks[0], {
    leak_id: "L1", pipe_id: "P3", position_percent: 50, area: 0.0005,
    start_time: 7200, repair_time: 43200,
  });
});

test("multiple points can be submitted for one hydraulic simulation", () => {
  const leaks = [point, { ...point, id: "L2", pipeId: "P4", positionPercent: 70 }];
  assert.deepEqual(validateLeakScenario(leaks, scenario, ["P3", "P4"]), []);
  assert.equal(canSimulateNow(leaks), true);
  assert.ok(validateLeakScenario([point, { ...point, id: "L1" }], scenario, ["P3"]).includes("Leak IDs must be unique and nonempty."));
  assert.ok(validateLeakScenario([point, { ...point, id: "L2" }], scenario, ["P3"]).includes("Two leaks cannot share the same pipe position."));
  assert.ok(validateLeakScenario(Array.from({ length: 6 }, (_, index) => ({ ...point, id: `L${index}`, positionPercent: index * 10 })), scenario, ["P3"]).includes("Use one to five leak points."));
});
