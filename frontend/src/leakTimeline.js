export function scenarioLeakPoints(configuration) {
  if (!configuration) return [];
  if (configuration.leaks?.length) return configuration.leaks;
  if (!configuration.pipe_id) return [];
  return [{
    leak_id: "L1", pipe_id: configuration.pipe_id,
    position_percent: Number(configuration.split_position ?? 0.5) * 100,
    start_time: configuration.start_time,
    repair_time: configuration.repair_time ?? configuration.end_time,
  }];
}

export function leakDetectionTime(leak, configuration) {
  const detection = Number(configuration?.detection_time ?? configuration?.start_time);
  return Number(leak.start_time) <= detection && detection < Number(leak.repair_time) ? detection : null;
}

export function leakStatusAt(leak, configuration, timeSeconds) {
  if (!leak || timeSeconds == null) return "planned";
  if (timeSeconds < Number(leak.start_time)) return "pending";
  if (timeSeconds >= Number(leak.repair_time)) return "repaired";
  const detection = leakDetectionTime(leak, configuration);
  return detection != null && timeSeconds >= detection ? "detected" : "undetected";
}

export function leakTimelineSegments(leak, configuration) {
  const duration = Number(configuration?.duration_seconds);
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const start = Number(leak.start_time);
  const repair = Number(leak.repair_time);
  const detection = leakDetectionTime(leak, configuration);
  const sections = [
    ["pending", 0, start],
    ["undetected", start, detection ?? repair],
    ...(detection == null ? [] : [["detected", detection, repair]]),
    ["repaired", repair, duration],
  ];
  return sections.filter(([, from, to]) => to > from).map(([status, from, to]) => ({
    status, left: 100 * from / duration, width: 100 * (to - from) / duration,
  }));
}
