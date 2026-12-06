import test from "node:test";
import assert from "node:assert/strict";
import { leakDetectionTime, leakStatusAt, leakTimelineSegments, scenarioLeakPoints } from "./leakTimeline.js";

test("staggered leaks use their own start and repair times and the shared detection event", () => {
  const config = {
    duration_seconds: 21600, detection_time: 7200,
    leaks: [
      { leak_id: "A", pipe_id: "P3", position_percent: 25, start_time: 3600, repair_time: 10800 },
      { leak_id: "B", pipe_id: "P4", position_percent: 75, start_time: 10800, repair_time: 18000 },
    ],
  };
  const [a, b] = scenarioLeakPoints(config);
  assert.equal(leakStatusAt(a, config, 0), "pending");
  assert.equal(leakStatusAt(a, config, 3600), "undetected");
  assert.equal(leakStatusAt(a, config, 7200), "detected");
  assert.equal(leakStatusAt(a, config, 10800), "repaired");
  assert.equal(leakStatusAt(b, config, 10800), "undetected");
  assert.equal(leakDetectionTime(b, config), null);
  assert.deepEqual(leakTimelineSegments(a, config).map(({ status }) => status), ["pending", "undetected", "detected", "repaired"]);
  assert.deepEqual(leakTimelineSegments(b, config).map(({ status }) => status), ["pending", "undetected", "repaired"]);
});

test("legacy one-hole configuration still supplies a timeline point", () => {
  assert.deepEqual(scenarioLeakPoints({ pipe_id: "P3", split_position: 0.4, start_time: 3600, end_time: 7200 }), [{
    leak_id: "L1", pipe_id: "P3", position_percent: 40, start_time: 3600, repair_time: 7200,
  }]);
});
