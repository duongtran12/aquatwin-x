import { useEffect, useMemo, useState } from "react";
import NetworkMap from "./NetworkMap";
import LeakTimeline from "./LeakTimeline";
import { leakDetectionTime, leakStatusAt, scenarioLeakPoints } from "../leakTimeline.js";
import { numeric, stepLookup, valveLinkId } from "../networkVisuals.js";

const format = (value, digits = 2) => numeric(value) == null ? "—" : Number(value).toFixed(digits);

function NetworkViewer({ network, failureResult, manualResult, optimizationResult, runtimeMode, selectedPipe, scenario, onChoosePipe, t }) {
  const [view, setView] = useState("failure");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selection, setSelection] = useState(null);
  useEffect(() => { if (manualResult || optimizationResult?.best_candidate?.time_steps) setView("recovery"); }, [manualResult, optimizationResult]);
  useEffect(() => { if (failureResult) setIndex(Math.max(0, failureResult.time_steps.findIndex((step) => step.time_seconds >= Number(failureResult.configuration?.start_time ?? 0)))); }, [failureResult]);

  const recoveryResult = manualResult?.recovery || optimizationResult?.best_candidate;
  const incidentResult = failureResult || manualResult?.failure;
  const result = view === "recovery" && recoveryResult ? recoveryResult : incidentResult;
  const steps = result?.time_steps || [];
  const currentIndex = Math.min(index, Math.max(0, steps.length - 1));
  const step = steps[currentIndex] || null;
  const elements = view === "recovery" && recoveryResult ? manualResult?.elements || recoveryResult.elements : failureResult?.elements || network?.elements;
  const configuration = incidentResult?.configuration || manualResult?.configuration || optimizationResult?.scenario;
  const timelineConfiguration = configuration ? { ...configuration, duration_seconds: configuration.duration_seconds ?? steps.at(-1)?.time_seconds } : null;
  const leakPoints = scenarioLeakPoints(configuration);
  const leakNodeIds = incidentResult?.leak_node_ids || manualResult?.leak_node_ids || (incidentResult?.leak_node_id ? { [leakPoints[0]?.leak_id || "L1"]: incidentResult.leak_node_id } : {});
  const leakNodeId = Object.keys(leakNodeIds).length === 1 ? Object.values(leakNodeIds)[0] : null;
  const actions = view === "recovery" ? manualResult?.actions || recoveryResult?.applied_actions || recoveryResult?.actions || [] : [];
  const requiredPressure = view === "recovery" ? manualResult?.required_pressure ?? recoveryResult?.required_pressure : failureResult?.required_pressure;
  const values = useMemo(() => stepLookup(step), [step]);
  const details = useMemo(() => {
    if (!selection || !elements) return null;
    if (selection.kind === "valve") {
      const valve = network?.valves?.find((item) => item.valve_id === selection.id);
      if (!valve) return null;
      const linkId = valveLinkId(valve, elements, selectedPipe, leakPoints, leakNodeIds);
      const action = actions.find((item) => item.valve_id === valve.valve_id);
      const closure = action?.closure_time_seconds ?? configuration?.closure_time;
      const restore = action?.restore_time_seconds ?? configuration?.repair_time;
      const active = step && closure != null && restore != null && step.time_seconds >= closure && step.time_seconds < restore;
      return { title: valve.valve_id, kind: t("Valve"), rows: [[t("Pipe"), linkId], [t("Location"), t(valve.endpoint)], [t("Command"), active && action?.status === "CLOSED" ? t("Closed") : t("Open / unchanged")], [t("Close at"), action ? `${format(closure / 3600)} h` : "—"], [t("Reopen at"), action ? `${format(restore / 3600)} h` : "—"], [t("Pipe status"), values.links.get(linkId)?.status === 0 ? t("Closed") : values.links.get(linkId)?.status === 1 ? t("Open") : "—"]] };
    }
    if (selection.kind === "leak") {
      const leak = step?.leaks?.find((item) => item.leak_id === selection.id);
      const planned = leakPoints.find((item) => item.leak_id === selection.id) || (!configuration ? scenario.previewLeaks?.find((item) => item.id === selection.id) : null);
      if (!leak && !planned) return null;
      const pipeId = leak?.pipe_id || planned?.pipe_id || planned?.pipeId;
      const position = leak?.position_percent ?? planned?.position_percent ?? planned?.positionPercent;
      const node = values.nodes.get(leak?.node_id || leakNodeIds[selection.id]);
      const summary = result?.summary?.leaks?.find((item) => item.leak_id === selection.id);
      const status = leakStatusAt(planned, configuration, step?.time_seconds);
      const detectedAt = planned && configuration ? leakDetectionTime(planned, configuration) : null;
      const start = planned?.start_time ?? (planned?.startHour != null ? Number(planned.startHour) * 3600 : null);
      const repair = planned?.repair_time ?? (planned?.repairHour != null ? Number(planned.repairHour) * 3600 : null);
      return { title: selection.id, kind: t("Leak point"), rows: [
        [t("Failure pipe"), pipeId], [t("Position along pipe (%)"), `${format(position, 1)}%`],
        [t("Status"), t(`Leak status: ${status}`)],
        [t("Started"), start == null ? "—" : `${format(start / 3600)} h`],
        [t("Detected"), detectedAt == null ? "—" : `${format(detectedAt / 3600)} h`],
        [t("Repaired"), repair == null ? "—" : `${format(repair / 3600)} h`],
        [t("Leak flow"), `${format(leak?.flowrate, 6)} m³/s`],
        [t("Volume in this step"), `${format(leak?.leakage_volume_interval, 3)} m³`],
        [t("Accumulated volume"), `${format(leak?.cumulative_leakage_volume, 3)} m³`],
        [t("Scenario total"), `${format(summary?.total_leakage_volume, 3)} m³`],
        [t("Pressure"), `${format(node?.state_pressure)} m`],
      ] };
    }
    if (selection.kind === "node") {
      const node = elements.nodes.find((item) => item.id === selection.id);
      const value = values.nodes.get(selection.id);
      if (!node) return null;
      return { title: node.id, kind: t(node.type), rows: [[t("Pressure"), `${format(value?.state_pressure ?? value?.pressure)} m`], [t("Demand delivered"), `${format(value?.state_demand ?? value?.demand, 6)} m³/s`], [t("Base demand"), `${format(node.base_demand, 6)} m³/s`], [t("Elevation"), `${format(node.elevation)} m`], [t("Source head"), `${format(node.base_head)} m`]] };
    }
    const link = elements.links.find((item) => item.id === selection.id);
    const value = values.links.get(selection.id);
    if (!link) return null;
    const flow = numeric(value?.flowrate);
    return { title: link.id, kind: t(link.type), rows: [[t("From → to"), `${link.source} → ${link.target}`], [t("Flow"), `${format(flow, 6)} m³/s`], [t("Actual direction"), flow == null ? "—" : flow >= 0 ? `${link.source} → ${link.target}` : `${link.target} → ${link.source}`], [t("Velocity"), `${format(value?.velocity, 3)} m/s`], [t("Status"), value?.status === 0 ? t("Closed") : value?.status === 1 ? t("Open") : "—"], [t("Diameter"), `${format(link.diameter, 3)} m`], [t("Length"), `${format(link.length)} m`]] };
  }, [selection, elements, network, actions, step, values, scenario, selectedPipe, leakNodeIds, leakPoints, configuration, result, t]);

  useEffect(() => {
    if (!playing || steps.length < 2) return undefined;
    const timer = window.setInterval(() => setIndex((value) => value >= steps.length - 1 ? 0 : value + 1), 700);
    return () => window.clearInterval(timer);
  }, [playing, steps.length]);
  useEffect(() => { setPlaying(false); setSelection(null); }, [network]);

  return <article className="panel map-panel">
    <div className="panel-heading"><div><p className="section-label">{t("NETWORK DIGITAL TWIN")}</p><h2>{t("Distribution network")}</h2></div><div className="map-mode">{t("Source")} ◇ · {t("Consumer")} ● · {t("Valve")} ◆ · {t("Leak")} ★</div></div>
    <div className="map-toolbar">
      <div className="map-view-switch"><button type="button" className={view === "failure" ? "active" : ""} onClick={() => setView("failure")}>{t("Failure")}</button><button type="button" className={view === "recovery" ? "active" : ""} disabled={!recoveryResult?.time_steps?.length} onClick={() => setView("recovery")}>{t("Recovery")}</button></div>
      <span>{step ? `${t("Time")} ${format(step.time_seconds / 3600, 2)} h · ${t(step.stage || "—")}` : t("Run a simulation to see WNTR results")}</span>
      <span className="map-source">{runtimeMode === "demo" && step ? t("Synthetic demo") : step ? "WNTR" : t("Topology only")}</span>
    </div>
    <div className="map-content">
      {elements ? <NetworkMap elements={elements} step={step} valves={network?.valves || []} actions={actions} leakNodeId={leakNodeId} leakNodeIds={leakNodeIds} leakPoints={leakPoints} configuration={configuration} previewLeaks={incidentResult ? [] : scenario.previewLeaks || []} requiredPressure={requiredPressure} coordinateComplete={network?.validation?.coordinate_complete ?? true} selectedPipe={selectedPipe} scenario={scenario} selectedElement={selection} onSelectElement={setSelection} t={t} /> : <div className="loading-block">{t("Loading network model...")}</div>}
      <aside className="map-inspector">{details ? <><p className="section-label">{details.kind}</p><h3>{details.title}</h3>{details.rows.map(([label, value]) => <div className="inspect-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}{selection?.kind === "link" && network?.elements?.links?.some((link) => link.id === selection.id && link.type === "pipe") && <button type="button" onClick={() => onChoosePipe(selection.id)}>{t("Use as incident pipe")}</button>}</> : <><p className="section-label">{t("ELEMENT DETAILS")}</p><h3>{t("Select an element")}</h3><p>{t("Click a node, pipe, valve or leak point to inspect its values at this time.")}</p></>}</aside>
    </div>
    <div className="map-timebar"><button type="button" disabled={steps.length < 2} onClick={() => setPlaying((value) => !value)}>{playing ? t("Pause") : t("Play")}</button><input type="range" min="0" max={Math.max(0, steps.length - 1)} value={currentIndex} disabled={!steps.length} onChange={(event) => setIndex(Number(event.target.value))} aria-label={t("Simulation time")} /><strong>{step ? `${format(step.time_seconds / 3600, 2)} / ${format(steps.at(-1).time_seconds / 3600, 2)} h` : "—"}</strong></div>
    {timelineConfiguration && step && <LeakTimeline configuration={timelineConfiguration} timeSeconds={step.time_seconds} selectedLeakId={selection?.kind === "leak" ? selection.id : null} onSelectLeak={(id) => setSelection({ kind: "leak", id })} t={t} />}
    {step?.leaks?.length > 0 && <div className="leak-readings"><h3>{t("Leak readings at this time")}</h3><div className="leak-readings__wrap"><table><thead><tr><th>{t("Leak ID")}</th><th>{t("Failure pipe")}</th><th>{t("Position along pipe (%)")}</th><th>{t("Leak flow")}</th><th>{t("Volume in this step")}</th><th>{t("Accumulated volume")}</th><th>{t("Scenario total")}</th></tr></thead><tbody>{step.leaks.map((leak) => <tr key={leak.leak_id} className={selection?.kind === "leak" && selection.id === leak.leak_id ? "leak-readings__selected" : ""} onClick={() => setSelection({ kind: "leak", id: leak.leak_id })}><td>{leak.leak_id}</td><td>{leak.pipe_id}</td><td>{format(leak.position_percent, 1)}%</td><td>{format(leak.flowrate, 6)} m³/s</td><td>{format(leak.leakage_volume_interval, 3)} m³</td><td>{format(leak.cumulative_leakage_volume, 3)} m³</td><td>{format((result?.summary?.leaks || []).find((item) => item.leak_id === leak.leak_id)?.total_leakage_volume, 3)} m³</td></tr>)}<tr className="leak-readings__total"><td colSpan="3">{t("Entire network")}</td><td>{format(step.metrics?.leak_flowrate, 6)} m³/s</td><td>{format(step.metrics?.leakage_volume_interval, 3)} m³</td><td>{format(step.metrics?.cumulative_leakage_volume, 3)} m³</td><td>{format(result?.summary?.total_leakage_volume, 3)} m³</td></tr></tbody></table></div></div>}
    <div className="map-legend" aria-label={t("Map legend")}><span className="legend-source">◆ {t("Source")}</span><span className="legend-consumer">● {t("Consumer")}</span><span className="legend-valve">◆ {t("Valve")}</span><span className="legend-leak">★ {t("Leak")}</span><span className="legend-flow">→ {t("Arrow = actual flow direction")}</span><span className="legend-flow">━ {t("Thicker line = higher flow")}</span><span className="legend-low">● {t("Red = low pressure or closed")}</span></div>
  </article>;
}

export default NetworkViewer;
