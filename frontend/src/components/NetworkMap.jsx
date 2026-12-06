import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";
import { linkVisual, numeric, stepLookup, valveLinkId } from "../networkVisuals.js";
import { leakStatusAt } from "../leakTimeline.js";

const leakColors = { planned: "#8776c7", pending: "#687985", undetected: "#e9ad55", detected: "#ed806c", repaired: "#51bd9b" };

function NetworkMap({ elements, step, valves, actions, leakNodeId, leakNodeIds = {}, leakPoints = [], configuration, previewLeaks = [], requiredPressure = 20, coordinateComplete = true, selectedPipe, scenario, selectedElement, onSelectElement, t }) {
  const containerRef = useRef(null);
  const graphRef = useRef(null);
  const onSelectRef = useRef(onSelectElement);
  const [markerVersion, setMarkerVersion] = useState(0);
  onSelectRef.current = onSelectElement;

  useEffect(() => {
    if (!containerRef.current || !elements) return undefined;
    const hasCoordinates = coordinateComplete && new Set(elements.nodes.map((node) => `${node.x}:${node.y}`)).size > 1;
    const leakIdByNode = new Map(Object.entries(leakNodeIds).map(([leakId, nodeId]) => [nodeId, leakId]));
    const nodes = elements.nodes.map((node) => ({
      data: { id: node.id, label: leakIdByNode.has(node.id) ? leakIdByNode.get(node.id) : node.id, kind: leakIdByNode.has(node.id) ? "leak" : "node", leakId: leakIdByNode.get(node.id), type: leakIdByNode.has(node.id) ? "leak" : node.type, color: "#238fa8", borderColor: "#b9edf1" },
      position: { x: numeric(node.x) || 0, y: -(numeric(node.y) || 0) },
    }));
    const links = elements.links.map((link) => ({
      data: { id: link.id, label: link.id.startsWith("AQX_SEG_") ? "" : link.id.endsWith("_LEAK_SEGMENT") ? `${selectedPipe}b` : leakNodeId && link.id === selectedPipe ? `${selectedPipe}a` : link.id, kind: "link", source: link.source, target: link.target, color: "#4a889a", thickness: 5, targetArrow: "none", sourceArrow: "none", selected: "no" },
    }));
    const graph = cytoscape({
      container: containerRef.current,
      elements: [...nodes, ...links],
      layout: hasCoordinates ? { name: "preset", fit: true, padding: 85 } : { name: "cose", fit: true, padding: 85, animate: false, randomize: false },
      minZoom: 0.3, maxZoom: 4, wheelSensitivity: 0.15,
      style: [
        { selector: "node", style: { width: 42, height: 42, "background-color": "data(color)", "border-width": 3, "border-color": "data(borderColor)", label: "data(label)", color: "#e8faff", "font-size": 15, "font-weight": 700, "text-valign": "bottom", "text-margin-y": 9, "text-background-color": "#071d26", "text-background-opacity": 0.88, "text-background-padding": 3 } },
        { selector: 'node[type = "reservoir"]', style: { shape: "diamond", width: 58, height: 58, "background-color": "#31c8a4", "border-color": "#bbffeb" } },
        { selector: 'node[type = "tank"]', style: { shape: "round-rectangle", width: 53, height: 53, "background-color": "#518fe0" } },
        { selector: 'node[type = "leak"]', style: { shape: "star", width: 36, height: 36, "font-size": 13, "background-color": "data(color)", "border-color": "#ffd3c9" } },
        { selector: 'node[type = "valve"]', style: { shape: "rectangle", width: 17, height: 17, "background-color": "data(color)", "border-width": 2, "border-color": "#ffe2a8", "font-size": 11 } },
        { selector: "edge", style: { width: "data(thickness)", "line-color": "data(color)", "target-arrow-color": "data(color)", "source-arrow-color": "data(color)", "target-arrow-shape": "data(targetArrow)", "source-arrow-shape": "data(sourceArrow)", "arrow-scale": 1.45, "curve-style": "bezier", label: "data(label)", color: "#b1d0d8", "font-size": 12, "font-weight": 700, "text-background-color": "#071d26", "text-background-opacity": 0.94, "text-background-padding": 4 } },
        { selector: '[selected = "yes"], [focused = "yes"]', style: { "overlay-color": "#ffd77a", "overlay-opacity": 0.28, "overlay-padding": 10 } },
      ],
    });
    graphRef.current = graph;
    graph.on("tap", "node, edge", (event) => {
      const kind = event.target.data("kind");
      if (kind) onSelectRef.current?.({ kind, id: kind === "valve" ? event.target.id().slice(9) : kind === "leak" ? event.target.data("leakId") || scenario?.previewLeakId || "__leak__" : event.target.id() });
    });
    const markerTimer = window.setTimeout(() => {
      if (graph.destroyed()) return;
      const markers = [];
      for (const valve of valves || []) {
        const link = graph.getElementById(valveLinkId(valve, elements, selectedPipe, leakPoints, leakNodeIds));
        if (!link.length) continue;
        const a = link.source().position(), b = link.target().position();
        const fraction = valve.endpoint === "end" ? 0.82 : 0.18;
        markers.push({ data: { id: `__valve__${valve.valve_id}`, label: "", kind: "valve", type: "valve", color: "#e9ad55" }, position: { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction } });
      }
      for (const [index, leak] of previewLeaks.entries()) {
        const link = graph.getElementById(leak.pipeId);
        if (link.length) {
          const a = link.source().position(), b = link.target().position();
          const fraction = Math.max(0, Math.min(1, Number(leak.positionPercent) / 100));
          markers.push({ data: { id: `__leak_preview__${index}`, label: leak.id, kind: "leak", leakId: leak.id, type: "leak", color: leakColors.planned }, position: { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction } });
        }
      }
      if (markers.length) graph.add(markers);
      graph.nodes('[type = "valve"], [type = "leak"]').lock();
      graph.fit(undefined, 80);
      setMarkerVersion((value) => value + 1);
    }, 0);
    return () => { window.clearTimeout(markerTimer); graph.destroy(); graphRef.current = null; };
  }, [elements, valves, leakNodeId, JSON.stringify(leakNodeIds), JSON.stringify(leakPoints), JSON.stringify(previewLeaks), selectedPipe, coordinateComplete]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph || !elements) return;
    const values = stepLookup(step);
    graph.batch(() => {
      for (const node of elements.nodes) {
        const item = graph.getElementById(node.id);
        if (!item.length) continue;
        const value = values.nodes.get(node.id);
        const pressure = numeric(value?.state_pressure ?? value?.pressure);
        const affected = value?.pressure_change != null && numeric(value.pressure_change) <= -2;
        item.data({ color: affected || pressure != null && pressure < requiredPressure ? "#ed806c" : "#238fa8", borderColor: affected ? "#ffd1c6" : "#b9edf1", focused: selectedElement?.id === node.id ? "yes" : "no" });
      }
      for (const link of elements.links) {
        const item = graph.getElementById(link.id);
        if (!item.length) continue;
        const value = values.links.get(link.id);
        const visual = linkVisual(value?.flowrate, value?.status ?? link.status, values.maximumFlowrate);
        item.data({ color: visual.color, thickness: visual.width, targetArrow: visual.targetArrow, sourceArrow: visual.sourceArrow, selected: selectedPipe === link.id ? "yes" : "no", focused: selectedElement?.kind === "link" && selectedElement.id === link.id ? "yes" : "no" });
      }
      for (const valve of valves || []) {
        const marker = graph.getElementById(`__valve__${valve.valve_id}`);
        if (!marker.length) continue;
        const action = (actions || []).find((item) => item.valve_id === valve.valve_id);
        const closure = action?.closure_time_seconds ?? configuration?.closure_time ?? Number(scenario.closureHour) * 3600;
        const restore = action?.restore_time_seconds ?? configuration?.repair_time ?? Number(scenario.endHour) * 3600;
        const active = step && step.time_seconds >= closure && step.time_seconds < restore;
        marker.data({ color: active && action?.status === "CLOSED" ? "#ed806c" : "#e9ad55", focused: selectedElement?.kind === "valve" && selectedElement.id === valve.valve_id ? "yes" : "no" });
      }
      for (const [leakId, nodeId] of Object.entries(leakNodeIds)) {
        const marker = graph.getElementById(nodeId);
        const point = leakPoints.find((item) => item.leak_id === leakId);
        const status = leakStatusAt(point, configuration, step?.time_seconds);
        if (marker.length) marker.data({ color: leakColors[status], focused: selectedElement?.kind === "leak" && selectedElement.id === leakId ? "yes" : "no" });
      }
      for (const [index, leak] of previewLeaks.entries()) {
        const preview = graph.getElementById(`__leak_preview__${index}`);
        if (preview.length) preview.data({ color: leakColors.planned, focused: selectedElement?.kind === "leak" && selectedElement.id === leak.id ? "yes" : "no" });
      }
    });
  }, [elements, step, valves, actions, leakNodeId, JSON.stringify(leakNodeIds), JSON.stringify(leakPoints), JSON.stringify(previewLeaks), configuration, requiredPressure, selectedPipe, scenario, selectedElement, markerVersion]);

  return <div className="network-map" ref={containerRef} role="img" aria-label={t("Water network map")} />;
}

export default NetworkMap;
