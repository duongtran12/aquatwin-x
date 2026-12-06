export const MAX_LEAKS = 5;

const numeric = (value) => value === "" || value == null ? NaN : Number(value);
const aligned = (hour, stepMinutes) => Number.isInteger(hour * 60 / stepMinutes);

export function validateLeakScenario(leaks, scenario, pipeIds = []) {
  const errors = [];
  const duration = numeric(scenario.durationHour);
  const step = numeric(scenario.stepMinutes);
  const detection = numeric(scenario.detectionHour);
  const closure = numeric(scenario.closureHour);
  if (!leaks.length || leaks.length > MAX_LEAKS) errors.push("Use one to five leak points.");
  if (!Number.isInteger(duration) || duration < 1 || duration > 168) errors.push("Duration must be 1–168 hours.");
  if (![15, 30, 60].includes(step) || duration * 60 / step > 288) errors.push("Choose a step that creates at most 288 intervals.");
  if (!Number.isFinite(detection) || !Number.isFinite(closure) || !aligned(detection, step) || !aligned(closure, step)) errors.push("Event times must align with the chosen step.");
  const ids = new Set();
  const locations = new Set();
  for (const leak of leaks) {
    const id = String(leak.id || "").trim();
    const position = numeric(leak.positionPercent);
    const area = numeric(leak.area);
    const start = numeric(leak.startHour);
    const repair = numeric(leak.repairHour);
    if (!id || ids.has(id)) errors.push("Leak IDs must be unique and nonempty.");
    ids.add(id);
    if (!pipeIds.includes(leak.pipeId)) errors.push("Choose an existing pipe for every leak.");
    if (!Number.isFinite(position) || position < 0 || position > 100) errors.push("Leak position must be from 0 to 100%.");
    const location = `${leak.pipeId}:${position}`;
    if (locations.has(location)) errors.push("Two leaks cannot share the same pipe position.");
    locations.add(location);
    if (!Number.isFinite(area) || area <= 0) errors.push("Leak area must be greater than zero.");
    if (!Number.isFinite(start) || !Number.isFinite(repair) || start < 0 || repair <= start || repair > duration) errors.push("Each leak must start before its repair within the duration.");
    if (!aligned(start, step) || !aligned(repair, step)) errors.push("Event times must align with the chosen step.");
  }
  const earliestStart = Math.min(...leaks.map((leak) => numeric(leak.startHour)));
  const latestRepair = Math.max(...leaks.map((leak) => numeric(leak.repairHour)));
  if (!(earliestStart <= detection && detection <= closure && closure < latestRepair)) errors.push("Use: first leak ≤ detection ≤ valve closure < last repair.");
  return [...new Set(errors)];
}

export function canSimulateNow(leaks) {
  return leaks.length >= 1 && leaks.length <= MAX_LEAKS;
}

export function buildLeakScenarioPayload(leaks, scenario) {
  return {
    leaks: leaks.map((leak) => ({
      leak_id: String(leak.id).trim(), pipe_id: leak.pipeId,
      position_percent: Number(leak.positionPercent), area: Number(leak.area),
      start_time: Number(leak.startHour) * 3600,
      repair_time: Number(leak.repairHour) * 3600,
    })),
    duration_seconds: Number(scenario.durationHour) * 3600,
    time_step_seconds: Number(scenario.stepMinutes) * 60,
    detection_time: Number(scenario.detectionHour) * 3600,
    closure_time: Number(scenario.closureHour) * 3600,
    discharge_coefficient: 0.75,
    pressure_drop_threshold: 2,
  };
}
