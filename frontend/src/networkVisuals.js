export const numeric = (value) => value == null || !Number.isFinite(Number(value)) ? null : Number(value);

export function linkVisual(flowrate, status, maximumFlowrate) {
  const flow = numeric(flowrate);
  const closed = status === 0 || String(status).toUpperCase() === "CLOSED";
  if (closed) return { color: "#ef7666", width: 5, targetArrow: "none", sourceArrow: "none", closed: true };
  if (flow == null) return { color: "#4a889a", width: 5, targetArrow: "none", sourceArrow: "none", closed: false };
  const relative = Math.min(1, Math.abs(flow) / Math.max(maximumFlowrate, 1e-9));
  return {
    color: Math.abs(flow) < 1e-9 ? "#57727c" : relative > 0.65 ? "#51d9de" : "#418ea9",
    width: 4 + relative * 9,
    targetArrow: flow > 1e-9 ? "triangle" : "none",
    sourceArrow: flow < -1e-9 ? "triangle" : "none",
    closed: false,
  };
}

export function stepLookup(step) {
  return {
    nodes: new Map((step?.nodes || []).map((node) => [node.id, node])),
    links: new Map((step?.links || []).map((link) => [link.id, link])),
    maximumFlowrate: Math.max(0, ...(step?.links || []).map((link) => Math.abs(numeric(link.flowrate) || 0))),
  };
}

export function valveLinkId(valve, elements, leakPipeId, leakPoints = [], leakNodeIds = {}) {
  if (valve.endpoint === "end") {
    const interior = leakPoints.filter((point) => point.pipe_id === valve.link_id && Number(point.position_percent) > 0 && Number(point.position_percent) < 100);
    if (interior.length) {
      const last = interior.reduce((best, point) => Number(point.position_percent) > Number(best.position_percent) ? point : best);
      const nodeId = leakNodeIds[last.leak_id];
      const segment = elements.links.find((link) => link.source === nodeId && link.type === "pipe");
      if (segment) return segment.id;
    }
  }
  const segment = `${leakPipeId}_LEAK_SEGMENT`;
  return valve.link_id === leakPipeId && valve.endpoint === "end" && elements.links.some((link) => link.id === segment)
    ? segment : valve.link_id;
}
