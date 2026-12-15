// Geometry always follows the INP link orientation, including reversed flows.
export function legs(link, frame, position = 0.5) {
  const flow = frame?.flow_m3_s;
  const split = link.id + "_LEAK_SEGMENT";
  const ids = Object.hasOwn(flow ?? {}, split) ? [link.id, split] : [link.id];
  return ids.map((id, index) => {
    const q = Number.isFinite(flow?.[id]) ? flow[id] : null;
    const closed = !!frame?.closed?.includes(id);
    const direction = closed || q === null || Math.abs(q) <= 1e-9 ? 0 : Math.sign(q);
    return {
      id,
      q,
      closed,
      direction,
      velocity:
        link.diameter > 0 && q !== null ? (4 * Math.abs(q)) / (Math.PI * link.diameter ** 2) : null,
      from: index ? position : 0,
      to: !index && ids.length === 2 ? position : 1,
    };
  });
}

export function supplyMinutes(summary, node) {
  return (
    summary.intervals[node]?.reduce(
      (minutes, interval) =>
        minutes + (interval.status === "out" ? (interval.end - interval.start) / 60 : 0),
      0,
    ) ?? 0
  );
}

export function sceneLayout(geo, record, frame, option) {
  const bypass = record.pipe_id === "p123";
  const points = bypass
    ? { n155: [65, 183], n159: [412, 183], n162: [412, 38], n551: [412, 326] }
    : {
        n1: [55, 193],
        n347: [151, 193],
        n348: [245, 193],
        n349: [339, 193],
        n350: [433, 193],
        n351: [649, 193],
      };
  const ids = bypass ? ["p123", "p84", "p570"] : ["p253", "p254", "p255", "p256", "p257"];
  const segments = [];
  const valves = [];
  for (const id of ids) {
    const link = geo.links.find((l) => l.id === id);
    if (!link || !points[link.source] || !points[link.target]) return null;
    const a = points[link.source],
      b = points[link.target];
    const at = (fraction) => a.map((value, i) => value + fraction * (b[i] - value));
    const parts = legs(link, frame, (record.position_percent ?? 50) / 100);
    for (const part of parts) {
      segments.push({ ...part, link, a: at(part.from), b: at(part.to) });
    }
    for (const end of ["start", "end"]) {
      const valve = "V_" + id + "_" + end.toUpperCase();
      const action = option.isolation.actions.find((item) => item.valve_id === valve);
      const standby = record.standby?.includes(valve);
      const relevant =
        action ||
        standby ||
        (id === "p123" &&
          record.options.some((o) => o.isolation.actions.some((item) => item.valve_id === valve)));
      if (!relevant) continue;
      const part = end === "start" ? parts[0] : parts.at(-1);
      const closed = frame.valve_closed?.[valve] ?? (standby ? part.closed : false);
      const fraction =
        end === "start"
          ? part.from + 0.22 * (part.to - part.from)
          : part.to - 0.22 * (part.to - part.from);
      valves.push({ id: valve, point: at(fraction), closed, vertical: a[0] === b[0] });
    }
  }
  return {
    points,
    segments,
    valves,
    leak: frame.leak_m3_s > 1e-9 ? segments.find((s) => s.to < 1)?.b : null,
  };
}
