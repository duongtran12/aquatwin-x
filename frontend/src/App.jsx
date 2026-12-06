import { useCallback, useEffect, useMemo, useState } from "react";
import { cancelJob, deleteNetwork, getHistory, getHistoryAnalytics, getHistoryItem, getNetwork, getNetworks, getSystemHealth, historyDownloadUrl, importNetwork, importValveRegistry, setHistoryArchived, simulateFailure, simulateWhatIf, startOptimization, waitForOptimization } from "./api/client";
import BatchExperiment from "./components/BatchExperiment";
import ExperimentAnalytics from "./components/ExperimentAnalytics";
import FitnessChart from "./components/FitnessChart";
import HistoryComparison from "./components/HistoryComparison";
import HistoryDetail from "./components/HistoryDetail";
import KpiCard from "./components/KpiCard";
import MetricComparison from "./components/MetricComparison";
import NetworkViewer from "./components/NetworkViewer";
import PlanComparison from "./components/PlanComparison";
import { languages, translate } from "./i18n.js";
import { describeNetworkImportError } from "./networkImportErrors.js";
import { buildLeakScenarioPayload, canSimulateNow, MAX_LEAKS, validateLeakScenario } from "./multiLeakScenario.js";
import { findScenarioPreset, SCENARIO_PRESETS } from "./scenarios";
import { resolveSystemStatus } from "./systemStatus";

const DEFAULT_NETWORK_ID = "aquatwin_demo";
const fixed = (value, digits = 2) => Number(value || 0).toFixed(digits);
const RUN_LABELS = { failure: "Failure", manual_recovery: "Manual recovery", optimization: "AI recovery" };
const STAGE_LABELS = { normal: "Before leak", undetected: "Leak undetected", detected: "Detected / response", isolated: "Valves closed", awaiting_repair: "Awaiting repair", repaired: "After repair" };

function StageTimeline({ title, stages, t }) {
  if (!stages) return null;
  return <div className="stage-timeline"><h3>{title}</h3><div className="stage-grid">{Object.entries(stages).map(([key, stage]) => (
    <div className="stage-card" key={key}><strong>{t(STAGE_LABELS[key] || key)}</strong><span>{stage.start_time_seconds / 3600}–{stage.end_time_seconds / 3600} h</span><span>{t("Min. service")} {fixed(stage.minimum_service_availability * 100, 1)}%</span><span>{t("Leakage")} {fixed(stage.total_leakage_volume, 3)} m³</span></div>
  ))}</div></div>;
}

function App() {
  const [language, setLanguage] = useState(() => window.localStorage.getItem("aquatwin_language") || "vi");
  const t = useCallback((text) => translate(language, text), [language]);
  useEffect(() => { window.localStorage.setItem("aquatwin_language", language); document.documentElement.lang = language; }, [language]);
  const [networks, setNetworks] = useState([]);
  const [systemHealth, setSystemHealth] = useState(null);
  const [networkId, setNetworkId] = useState(DEFAULT_NETWORK_ID);
  const [network, setNetwork] = useState(null);
  const [leaks, setLeaks] = useState([{ id: "L1", pipeId: "P3", positionPercent: 50, area: 0.0005, startHour: 2, repairHour: 12 }]);
  const selectedPipe = leaks[0]?.pipeId || "";
  const setSelectedPipe = (pipeId) => setLeaks((current) => current.map((leak, index) => index === 0 ? { ...leak, pipeId } : leak));
  const [selectedValves, setSelectedValves] = useState([]);
  const [scenario, setScenario] = useState({ durationHour: 24, stepMinutes: 60, detectionHour: 3, closureHour: 4 });
  const [failureResult, setFailureResult] = useState(null);
  const [manualResult, setManualResult] = useState(null);
  const [optimizationResult, setOptimizationResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyFilters, setHistoryFilters] = useState({ networkId: "all", runType: "all", runtimeMode: "all", archiveStatus: "active" });
  const [analytics, setAnalytics] = useState(null);
  const [analyticsMode, setAnalyticsMode] = useState("all");
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [comparisonIds, setComparisonIds] = useState([]);
  const [comparisonItems, setComparisonItems] = useState(null);
  const [comparisonBusy, setComparisonBusy] = useState(false);
  const [historyBusy, setHistoryBusy] = useState("");
  const [busy, setBusy] = useState("");
  const [optimizationJob, setOptimizationJob] = useState(null);
  const [optimizerConfig, setOptimizerConfig] = useState({
    populationSize: 20,
    generations: 20,
    maxActions: 2,
    seed: 42,
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [networkImportBusy, setNetworkImportBusy] = useState(false);
  const [screen, setScreen] = useState("workflow");

  const scenarioErrors = useMemo(() => validateLeakScenario(leaks, scenario, (network?.elements?.links || []).filter((link) => link.type === "pipe").map((link) => link.id)), [leaks, scenario, network]);
  const scenarioValid = scenarioErrors.length === 0;
  const simulationReady = scenarioValid && canSimulateNow(leaks);
  const recoveryReady = scenarioValid && (network?.runtime?.effective_mode === "real" || leaks.length === 1 && Number(leaks[0]?.positionPercent) >= 5 && Number(leaks[0]?.positionPercent) <= 95);
  const activeScenarioPreset = useMemo(() => leaks.length === 1 ? findScenarioPreset({ leakArea: leaks[0].area, startHour: leaks[0].startHour, endHour: leaks[0].repairHour }) : null, [leaks]);
  const optimizerErrors = useMemo(() => {
    const errors = [];
    if (!Number.isInteger(optimizerConfig.populationSize) || optimizerConfig.populationSize < 4 || optimizerConfig.populationSize > 100) errors.push("Population must be from 4 to 100.");
    if (!Number.isInteger(optimizerConfig.generations) || optimizerConfig.generations < 1 || optimizerConfig.generations > 200) errors.push("Generations must be from 1 to 200.");
    if (!Number.isInteger(optimizerConfig.maxActions) || optimizerConfig.maxActions < 1 || optimizerConfig.maxActions > 5) errors.push("Action limit must be from 1 to 5.");
    if (!Number.isInteger(optimizerConfig.seed)) errors.push("Seed must be an integer.");
    return errors;
  }, [optimizerConfig]);
  const optimizerValid = optimizerErrors.length === 0;

  const refreshHistory = useCallback(() => (
    getHistory(20, historyFilters).then(setHistory).catch((requestError) => setError(requestError.message))
  ), [historyFilters]);

  const refreshAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      setAnalytics(await getHistoryAnalytics(analyticsMode));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAnalyticsLoading(false);
    }
  }, [analyticsMode]);

  useEffect(() => {
    getNetworks().then(setNetworks).catch((requestError) => setError(requestError.message));
    getSystemHealth().then(setSystemHealth).catch(() => setSystemHealth({ status: "unavailable" }));
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  useEffect(() => {
    setNetwork(null);
    setFailureResult(null);
    setManualResult(null);
    setOptimizationResult(null);
    getNetwork(networkId).then(setNetwork).catch((requestError) => setError(requestError.message));
  }, [networkId]);

  useEffect(() => {
    refreshAnalytics();
  }, [refreshAnalytics]);

  useEffect(() => {
    if (!network) return;
    const pipes = network.elements.links.filter((link) => link.type === "pipe");
    setLeaks((current) => current.map((leak) => pipes.some((pipe) => pipe.id === leak.pipeId) ? leak : { ...leak, pipeId: pipes[0]?.id || "" }));
  }, [network, selectedPipe]);

  const failedPipeKey = [...new Set(leaks.map((leak) => leak.pipeId))].sort().join("|");
  useEffect(() => {
    if (!network) return;
    const failedPipes = new Set(failedPipeKey.split("|").filter(Boolean));
    setSelectedValves(network.valves.filter((valve) => failedPipes.has(valve.link_id)).map((valve) => valve.valve_id));
  }, [network, failedPipeKey]);

  useEffect(() => {
    setFailureResult(null);
    setManualResult(null);
    setOptimizationResult(null);
    setNotice("");
  }, [leaks, scenario]);

  const scenarioPayload = useCallback(() => buildLeakScenarioPayload(leaks, scenario), [leaks, scenario]);
  const updateLeak = (index, field, value) => setLeaks((current) => current.map((leak, itemIndex) => itemIndex === index ? { ...leak, [field]: value } : leak));
  const addLeak = () => setLeaks((current) => {
    if (current.length >= MAX_LEAKS) return current;
    let serial = 1;
    while (current.some((leak) => leak.id === `L${serial}`)) serial += 1;
    const pipeId = current[0].pipeId;
    const positionPercent = [70, 30, 85, 15, 50].find((position) => !current.some((leak) => leak.pipeId === pipeId && Number(leak.positionPercent) === position)) ?? 50;
    return [...current, { id: `L${serial}`, pipeId, positionPercent, area: 0.0002, startHour: current[0].startHour, repairHour: current[0].repairHour }];
  });

  const execute = async (taskName, action, successMessage) => {
    setBusy(taskName);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  };

  const runFailure = () => execute("failure", async () => {
    setFailureResult(await simulateFailure(networkId, scenarioPayload()));
    setManualResult(null);
    setOptimizationResult(null);
    await Promise.all([refreshHistory(), refreshAnalytics()]);
    navigateTo("impact");
  }, "Failure simulation completed and saved to history.");

  const runManualRecovery = () => execute("manual", async () => {
    setManualResult(await simulateWhatIf(
      networkId,
      scenarioPayload(),
      selectedValves.map((valveId) => ({ valve_id: valveId, status: "CLOSED" })),
    ));
    setOptimizationResult(null);
    await Promise.all([refreshHistory(), refreshAnalytics()]);
    navigateTo("compare");
  }, "Manual recovery evaluated and saved to history.");

  const runAiRecovery = () => execute("optimization", async () => {
    setOptimizationJob({ status: "queued", progress: { percent: 0, message: "Waiting to start" } });
    const job = await startOptimization(networkId, scenarioPayload(), optimizerConfig);
    setOptimizationJob(job);
    setOptimizationResult(await waitForOptimization(job.job_id, setOptimizationJob));
    setManualResult(null);
    await Promise.all([refreshHistory(), refreshAnalytics()]);
    navigateTo("compare");
  }, "AI recovery completed and saved to history.");

  const cancelOptimization = async () => {
    if (!optimizationJob?.job_id || busy !== "optimization") return;
    setError("");
    try {
      setOptimizationJob(await cancelJob(optimizationJob.job_id));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const updateOptimizerConfig = (field, value) => {
    setOptimizerConfig((current) => ({ ...current, [field]: Number(value) }));
    setOptimizationResult(null);
  };

  const updateHistoryFilter = (field, value) => {
    setHistoryFilters((current) => ({ ...current, [field]: value }));
  };

  const openHistory = async (runId) => {
    setHistoryBusy(runId);
    setError("");
    try {
      setSelectedHistory(await getHistoryItem(runId));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setHistoryBusy("");
    }
  };

  const toggleHistoryComparison = (runId) => {
    setComparisonItems(null);
    setComparisonIds((current) => {
      if (current.includes(runId)) return current.filter((item) => item !== runId);
      return current.length < 2 ? [...current, runId] : [current[1], runId];
    });
  };

  const compareHistory = async () => {
    if (comparisonIds.length !== 2) return;
    setComparisonBusy(true);
    setError("");
    try {
      setComparisonItems(await Promise.all(comparisonIds.map(getHistoryItem)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setComparisonBusy(false);
    }
  };

  const updateHistoryArchive = async (item) => {
    setHistoryBusy(item.run_id);
    setError("");
    setNotice("");
    try {
      await setHistoryArchived(item.run_id, !item.archived);
      setComparisonIds((current) => current.filter((runId) => runId !== item.run_id));
      setComparisonItems(null);
      if (selectedHistory?.run_id === item.run_id) setSelectedHistory(null);
      await Promise.all([refreshHistory(), refreshAnalytics()]);
      setNotice(item.archived ? "Run restored to active history." : "Run archived. Its evidence remains available.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setHistoryBusy("");
    }
  };

  const handleNetworkImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNetworkImportBusy(true);
    setError("");
    setNotice("");
    try {
      const imported = await importNetwork(file);
      setNetworks(await getNetworks());
      setNetworkId(imported.network.name);
      setNotice(`${t("Network imported")}: ${imported.network.name} · ${imported.valves.length} ${t("virtual valves")}.`);
    } catch (requestError) {
      setError(describeNetworkImportError(requestError.message, language));
    } finally {
      setNetworkImportBusy(false);
    }
  };

  const handleNetworkDelete = async () => {
    if (network?.source !== "uploaded" || busy) return;
    if (!window.confirm(`${t("Delete uploaded network")} ${networkId}? ${t("Saved run history will be kept.")}`)) return;
    setNetworkImportBusy(true);
    setError("");
    setNotice("");
    try {
      await deleteNetwork(networkId);
      const availableNetworks = await getNetworks();
      setNetworks(availableNetworks);
      setNetworkId(availableNetworks.some((item) => item.name === DEFAULT_NETWORK_ID)
        ? DEFAULT_NETWORK_ID
        : availableNetworks[0]?.name || "");
      setNotice(`${t("Network deleted")}: ${networkId}. ${t("Historical run evidence was preserved.")}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setNetworkImportBusy(false);
    }
  };

  const handleValveImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || network?.source !== "uploaded" || busy) return;
    setNetworkImportBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await importValveRegistry(networkId, file);
      setNetwork(updated);
      setNotice(`${t("Valve registry updated")}: ${updated.valves.length} ${t("surveyed valve locations")}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setNetworkImportBusy(false);
    }
  };

  const worstStep = useMemo(() => {
    if (!failureResult?.time_steps?.length) return null;
    return failureResult.time_steps.reduce((worst, step) => (
      step.metrics.service_availability < worst.metrics.service_availability ? step : worst
    ));
  }, [failureResult]);


  const failureSummary = failureResult?.summary || manualResult?.failure?.summary || optimizationResult?.failure_summary;
  const recoverySummary = optimizationResult?.best_candidate?.summary || manualResult?.recovery?.summary;
  const bestActions = optimizationResult?.best_candidate?.applied_actions || optimizationResult?.best_candidate?.actions || manualResult?.actions || [];
  const nodeCount = (network?.network?.junctions || 0) + (network?.network?.reservoirs || 0);
  const runtime = network?.runtime;
  const resultRuntime = optimizationResult?.runtime || manualResult?.runtime || failureResult?.runtime;
  const activeMode = resultRuntime?.mode || runtime?.effective_mode;
  const demoMode = activeMode === "demo";
  const runtimeUnavailable = activeMode === "unavailable";
  const systemStatus = resolveSystemStatus(systemHealth, runtime);
  const pipeLinks = useMemo(() => (network?.elements?.links || []).filter((link) => link.type === "pipe"), [network]);
  const valveTemplate = useMemo(() => {
    if (!pipeLinks.length) return "";
    return JSON.stringify({
      network: networkId,
      valves: [
        { valve_id: "SV-001", link_id: pipeLinks[0].id, endpoint: "start" },
        { valve_id: "SV-002", link_id: pipeLinks[0].id, endpoint: "end" },
      ],
    }, null, 2);
  }, [networkId, pipeLinks]);
  const workflowSteps = [
    { id: "network", label: "Choose network", ready: Boolean(network) },
    { id: "scenario", label: "Create incident", ready: Boolean(network && selectedPipe && scenarioValid) },
    { id: "impact", label: "View impact", ready: Boolean(failureSummary) },
    { id: "recovery", label: "Try recovery", ready: Boolean(recoverySummary) },
    { id: "compare", label: "Compare plans", ready: Boolean(recoverySummary) },
  ];
  const currentStep = recoverySummary ? 4 : failureSummary ? 2 : network ? 1 : 0;
  const navigateTo = (id, targetScreen = "workflow") => {
    setScreen(targetScreen);
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const toggleValve = (valveId) => setSelectedValves((current) => (
    current.includes(valveId) ? current.filter((item) => item !== valveId) : [...current, valveId]
  ));

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <button className="brand brand-button" type="button" onClick={() => navigateTo("overview")}><span className="brand-mark">AX</span><span><strong>AquaTwin</strong><small>{t("Decision system")}</small></span></button>
        <nav>
          <button className={`nav-link ${screen === "workflow" ? "nav-link--active" : ""}`} type="button" onClick={() => navigateTo("network")}><span>01</span>{t("Guided workflow")}</button>
          <button className={`nav-link ${screen === "research" ? "nav-link--active" : ""}`} type="button" onClick={() => navigateTo("research", "research")}><span>02</span>{t("Research & history")}</button>
        </nav>
        <div className={`sidebar-note sidebar-note--${systemStatus.key}`} title={systemHealth?.build_commit ? `Build ${systemHealth.build_commit}` : undefined}><span className="status-dot" /><div><strong>{t(systemStatus.title)}</strong><small>{t(systemStatus.detail)}{systemHealth?.version ? ` · v${systemHealth.version}` : ""}</small></div></div>
      </aside>

      <main className="dashboard">
        <header className="topbar" id="overview">
          <div><p className="eyebrow">{t("WATER NETWORK OPERATIONS")}</p><h1>{t("Resilience control room")}</h1></div>
          <label className="language-switch"><span>Language / Ngôn ngữ</span><select aria-label="Language / Ngôn ngữ" value={language} onChange={(event) => setLanguage(event.target.value)}>{languages.map((item) => <option value={item.code} key={item.code}>{item.label}</option>)}</select></label>
        </header>
        {screen === "workflow" && <>
          <div className="workflow-intro"><div><p className="section-label">{t("WORKFLOW")}</p><h2>{t("From incident to recovery decision")}</h2><p>{t("Follow the five steps below. Results remain available while you compare options.")}</p></div><span>{t("Step")} {Math.min(currentStep + 1, 5)} / 5</span></div>
          <nav className="workflow-steps" aria-label={t("Workflow steps")}>{workflowSteps.map((step, index) => <button className={`workflow-step ${index === currentStep ? "workflow-step--current" : ""} ${step.ready ? "workflow-step--ready" : ""}`} key={step.id} type="button" onClick={() => navigateTo(step.id)} aria-current={index === currentStep ? "step" : undefined}><span>{String(index + 1).padStart(2, "0")}</span><strong>{t(step.label)}</strong><small>{t(step.ready ? "Ready" : "Next")}</small></button>)}</nav>
          <section className="network-setup panel" id="network">
            <div className="workflow-section-heading"><span>01</span><div><p className="section-label">{t("CHOOSE NETWORK")}</p><h2>{t("Select an EPANET network")}</h2><p>{t("Use the sample network or import your own .inp file. Then choose a pipe in the next step.")}</p></div></div>
            <div className="network-controls">
            <label className="network-badge">
              <span>{t("Active network")} / {activeMode || t("loading")}</span>
              <select value={networkId} onChange={(event) => setNetworkId(event.target.value)}>
                {networks.map((item) => <option key={item.name} value={item.name}>{item.name}{item.source === "uploaded" ? ` (${t("uploaded")})` : ""}</option>)}
              </select>
            </label>
            <label className={networkImportBusy ? "network-import network-import--busy" : "network-import"}>
              <input type="file" accept=".inp" disabled={networkImportBusy} onChange={handleNetworkImport} />
              <span>{t(networkImportBusy ? "Importing..." : "Import EPANET .inp")}</span>
              <small>{t("Max 5 MB / valves generated automatically")}</small>
            </label>
            {network?.source === "uploaded" && <label className={networkImportBusy ? "valve-import valve-import--busy" : "valve-import"}>
              <input type="file" accept=".json,application/json" disabled={networkImportBusy || Boolean(busy)} onChange={handleValveImport} />
              <span>{t("Import valves JSON")}</span>
              <small>{network.valves.length} {t(network.valve_source || "active")} {t("locations")}</small>
            </label>}
            {network?.source === "uploaded" && <button className="network-delete" type="button" disabled={networkImportBusy || Boolean(busy)} onClick={handleNetworkDelete}>{t("Delete")}</button>}
            </div>
            {network && <div className="network-facts"><span><strong>{network.network?.junctions ?? "—"}</strong> {t("consumer nodes")}</span><span><strong>{network.network?.pipes ?? "—"}</strong> {t("pipes")}</span><span><strong>{network.valves?.length ?? "—"}</strong> {t("valve positions")}</span><span className="network-facts__mode">{t("Mode")}: <strong>{activeMode === "real" ? "WNTR" : t(activeMode || "loading")}</strong></span></div>}
            {network && <div className={`network-validation ${network.validation?.warnings?.length || network.source === "uploaded" && !network.validation ? "network-validation--warning" : ""}`}>
              <div><strong>{t(network.validation ? "INP validation passed" : network.source === "uploaded" ? "Legacy imported network" : "Built-in network")}</strong><span>{t(network.validation ? "WNTR hydraulic run passed before import." : network.source === "uploaded" ? "No stored validation report. Re-import the INP to check it." : "Sample network supplied with the project.")}</span></div>
              {network.validation && <div className="network-validation__facts"><span>{t("EPANET flow units")}: <strong>{network.validation.flow_units}</strong></span><span>{t("Displayed in")}: <strong>{network.validation.display_units}</strong></span><span>{t("Duration")}: <strong>{network.validation.duration_seconds / 3600} h</strong></span><span>{t("Hydraulic step")}: <strong>{network.validation.hydraulic_timestep_seconds / 60} min</strong></span><span>{t("Coordinates")}: <strong>{network.validation.coordinate_count}/{network.elements.nodes.length}</strong></span><span>{t("Source connection")}: <strong>{t("Checked")}</strong></span></div>}
              {network.validation?.warnings?.map((warning) => <p className="network-validation__warning" key={warning}>{t("Coordinates are incomplete; the map uses an automatic layout.")} {t("Missing nodes")}: {network.validation.missing_coordinate_ids?.join(", ")}{network.validation.missing_coordinate_count > 8 ? "…" : ""}</p>)}
            </div>}
            {network && <div className={`valve-provenance valve-provenance--${network.valve_source || "builtin"}`}><strong>{t(network.valve_source === "surveyed" ? "User-supplied surveyed valve registry" : network.valve_source === "generated" ? "Generated virtual valve positions" : "Sample valve registry")}</strong><span>{t(network.valve_source === "surveyed" ? "Locations come from the uploaded JSON; verify them against field records before operations." : network.valve_source === "generated" ? "These pipe-end markers are hypothetical and do not confirm installed valves." : "The bundled valve list is for the sample network.")}</span></div>}
            {network?.source === "uploaded" && <details className="valve-template"><summary>{t("Valve registry JSON format")}</summary><p>{t("List only surveyed valve locations. IDs must be unique and pipe IDs must exist in this network.")}</p><pre>{valveTemplate}</pre><a href={`data:application/json;charset=utf-8,${encodeURIComponent(valveTemplate)}`} download={`${networkId}_valves_template.json`}>{t("Download JSON template")}</a></details>}
          </section>
        </>}
        {demoMode && <div className="runtime-notice" role="status"><strong>{t("DEMO MODE")}</strong><span>{t(resultRuntime?.warning || "Synthetic preview data is active. Do not use demo results as hydraulic evidence.")}</span></div>}
        {runtimeUnavailable && <div className="alert" role="alert"><strong>{t("WNTR UNAVAILABLE")}</strong><span>{runtime?.error || t("Real hydraulic simulation cannot run in this environment.")}</span></div>}
        {error && <div className="alert" role="alert"><strong>{t("Request failed")}</strong><span>{t(error)}</span></div>}
        {notice && <div className="success-notice" role="status"><strong>{t("COMPLETED")}</strong><span>{t(notice)}</span><button type="button" onClick={() => setNotice("")} aria-label={t("Dismiss notification")}>×</button></div>}

        {screen === "workflow" && <>
        <section className="scenario-workflow" id="scenario">
          <div className="workflow-section-heading"><span>02</span><div><p className="section-label">{t("CREATE INCIDENT")}</p><h2>{t("Set up a pipe leak")}</h2><p>{t("Pick the failed pipe and event times, then run the hydraulic simulation.")}</p></div></div>
          <article className="panel scenario-panel">
            <div className="panel-heading"><div><p className="section-label">{t("SCENARIO BUILDER")}</p><h2>{t("Leak points")}</h2></div><span className="incident-pill">{leaks.length}/{MAX_LEAKS}</span></div>
            <p className="panel-copy">{t("Add up to five leak points on one or several pipes and simulate them together.")}</p>
            <div className="scenario-presets" aria-label={t("Quick incident scenarios")}>
              {SCENARIO_PRESETS.map((preset) => (
                <button
                  className={activeScenarioPreset === preset.id ? "scenario-preset scenario-preset--active" : "scenario-preset"}
                  disabled={Boolean(busy) || leaks.length !== 1}
                  key={preset.id}
                  onClick={() => { setLeaks((current) => [{ ...current[0], area: preset.scenario.leakArea, startHour: preset.scenario.startHour, repairHour: preset.scenario.endHour }]); setScenario({ ...scenario, durationHour: Math.max(Number(scenario.durationHour), preset.scenario.endHour), detectionHour: preset.scenario.startHour + 1, closureHour: preset.scenario.startHour + 2 }); }}
                  title={t(preset.description)}
                  type="button"
                >
                  <strong>{t(preset.label)}</strong>
                  <small>{preset.scenario.leakArea} m²</small>
                </button>
              ))}
            </div>
            <div className="leak-list">{leaks.map((leak, index) => <div className="leak-editor" key={index}>
              <div className="leak-editor__heading"><strong>{t("Leak point")} {index + 1}</strong><button type="button" className="leak-remove" disabled={Boolean(busy) || leaks.length === 1} onClick={() => setLeaks((current) => current.filter((_, itemIndex) => itemIndex !== index))}>{t("Remove point")}</button></div>
              <div className="leak-fields">
                <label><span>{t("Leak ID")}</span><input value={leak.id} onChange={(event) => updateLeak(index, "id", event.target.value)} disabled={Boolean(busy)} /></label>
                <label><span>{t("Failure pipe")}</span><select value={leak.pipeId} onChange={(event) => updateLeak(index, "pipeId", event.target.value)} disabled={Boolean(busy)}>{pipeLinks.map((link) => <option key={link.id} value={link.id}>{link.id}</option>)}</select></label>
                <label><span>{t("Position along pipe (%)")}</span><input type="number" min="0" max="100" step="1" value={leak.positionPercent} onChange={(event) => updateLeak(index, "positionPercent", event.target.value)} disabled={Boolean(busy)} /></label>
                <label><span>{t("Leak area (m²)")}</span><input type="number" min="0.000001" step="0.0001" value={leak.area} onChange={(event) => updateLeak(index, "area", event.target.value)} disabled={Boolean(busy)} /></label>
                <label><span>{t("Leak starts (hour)")}</span><input type="number" min="0" step="0.25" value={leak.startHour} onChange={(event) => updateLeak(index, "startHour", event.target.value)} disabled={Boolean(busy)} /></label>
                <label><span>{t("Repair complete (hour)")}</span><input type="number" min="0.25" step="0.25" value={leak.repairHour} onChange={(event) => updateLeak(index, "repairHour", event.target.value)} disabled={Boolean(busy)} /></label>
              </div>
            </div>)}</div>
            <button className="secondary-button leak-add" type="button" onClick={addLeak} disabled={Boolean(busy) || leaks.length >= MAX_LEAKS}>+ {t("Add leak point")}</button>
            <div className="two-fields">
              <div><label className="field-label" htmlFor="duration">{t("Total duration (hours)")}</label><input id="duration" type="number" min="1" max="168" value={scenario.durationHour} onChange={(event) => setScenario({ ...scenario, durationHour: event.target.value })} /></div>
              <div><label className="field-label" htmlFor="step">{t("Time step (minutes)")}</label><select id="step" value={scenario.stepMinutes} onChange={(event) => setScenario({ ...scenario, stepMinutes: Number(event.target.value) })}><option value="15">15</option><option value="30">30</option><option value="60">60</option></select></div>
              <div><label className="field-label" htmlFor="detection">{t("Detected (hour)")}</label><input id="detection" type="number" min="0" step="0.25" value={scenario.detectionHour} onChange={(event) => setScenario({ ...scenario, detectionHour: event.target.value })} /></div>
              <div><label className="field-label" htmlFor="closure">{t("Valves close (hour)")}</label><input id="closure" type="number" min="0" step="0.25" value={scenario.closureHour} onChange={(event) => setScenario({ ...scenario, closureHour: event.target.value })} /></div>
            </div>
            <div className="scenario-summary"><span>{t("Leak points")}</span><strong>{leaks.length}/{MAX_LEAKS}</strong></div>
            {!scenarioValid && <div className="validation-message">{scenarioErrors.map((message) => <span key={message}>{t(message)}</span>)}</div>}
            <button className="primary-button" type="button" disabled={Boolean(busy) || !network || !simulationReady} onClick={runFailure}>{t(busy === "failure" ? "Simulating..." : "Run failure simulation")}</button>
          </article>
        </section>

        <section id="impact">
          <div className="workflow-section-heading"><span>03</span><div><p className="section-label">{t("VIEW IMPACT")}</p><h2>{t("Inspect the network over time")}</h2><p>{t("Use the time slider and click map elements to inspect WNTR values.")}</p></div></div>
          <NetworkViewer network={network} failureResult={failureResult} manualResult={manualResult} optimizationResult={optimizationResult} runtimeMode={activeMode} selectedPipe={selectedPipe} scenario={{ ...scenario, endHour: leaks[0]?.repairHour, positionPercent: leaks[0]?.positionPercent, previewLeakId: leaks[0]?.id, leakCount: leaks.length, previewLeaks: leaks }} onChoosePipe={setSelectedPipe} t={t} />
          <div className="section-heading"><div><p className="section-label">{t("IMPACT ANALYSIS")}</p><h2>{t("Worst-state indicators")}</h2></div><span>{worstStep ? `${t("Snapshot at")} ${worstStep.time_seconds / 3600}h` : t("Awaiting simulation")}</span></div>
          <div className="kpi-grid">
            <KpiCard label={t("Service availability")} value={failureSummary ? `${fixed(failureSummary.minimum_service_availability * 100, 1)}%` : "--"} detail={t("Minimum during incident")} tone="cyan" />
            <KpiCard label={t("Pressure violations")} value={failureSummary?.maximum_pressure_violations ?? "--"} detail={t("Nodes below requirement")} tone="amber" />
            <KpiCard label={t("Affected nodes")} value={failureSummary?.maximum_affected_nodes ?? "--"} detail={t("Pressure loss ≥ 2 m")} tone="red" />
            <KpiCard label={t("Leakage volume")} value={failureSummary ? `${fixed(failureSummary.total_leakage_volume)} m³` : "--"} detail={t("Integrated over scenario")} tone="blue" />
          </div>
          <StageTimeline title={t("Failure timeline")} stages={failureResult?.stages || manualResult?.failure?.stages} t={t} />
          <StageTimeline title={t("Recovery timeline")} stages={manualResult?.recovery?.stages || optimizationResult?.best_candidate?.stages} t={t} />
        </section>

        <section className="recovery-grid" id="recovery">
          <div className="workflow-section-heading workflow-section-heading--full"><span>04</span><div><p className="section-label">{t("TRY RECOVERY")}</p><h2>{t("Test valve actions or ask GA")}</h2><p>{t("Evaluate a manual plan or let the genetic algorithm search for one.")}</p></div></div>
          <article className="panel recovery-panel">
            <div className="panel-heading"><div><p className="section-label">{t("WHAT-IF CONTROL")}</p><h2>{t("Manual isolation")}</h2></div></div>
            <p className="panel-copy">{t("Choose virtual valves to close, then evaluate service and leakage after isolation.")}</p>
            {!recoveryReady && <p className="multi-leak-notice">{t("Run a valid failure simulation in WNTR real mode before recovery.")}</p>}
            <div className="valve-grid">{(network?.valves || []).map((valve) => (
              <label className={selectedValves.includes(valve.valve_id) ? "valve-option valve-option--selected" : "valve-option"} key={valve.valve_id}>
                <input type="checkbox" checked={selectedValves.includes(valve.valve_id)} onChange={() => toggleValve(valve.valve_id)} /><span>{valve.valve_id}<small>{valve.link_id} / {valve.endpoint}</small></span>
              </label>
            ))}</div>
            <button className="secondary-button" type="button" disabled={Boolean(busy) || !failureSummary || !recoveryReady || selectedValves.length === 0} onClick={runManualRecovery}>{busy === "manual" ? t("Evaluating...") : `${t("Evaluate")} ${selectedValves.length} ${t("valve action(s)")}`}</button>
          </article>

          <article className="panel ai-panel">
            <div className="panel-heading"><div><p className="section-label">{t("AI RECOVERY")}</p><h2>{t("Genetic optimization")}</h2></div><span className="ai-badge">GA</span></div>
            <p className="panel-copy">{t("GA compares total leakage, service, pressure and affected area across the incident.")}</p>
            <div className="optimizer-config">
              <label><span>{t("Population")}</span><input type="number" min="4" max="100" value={optimizerConfig.populationSize} onChange={(event) => updateOptimizerConfig("populationSize", event.target.value)} disabled={Boolean(busy)} /></label>
              <label><span>{t("Generations")}</span><input type="number" min="1" max="200" value={optimizerConfig.generations} onChange={(event) => updateOptimizerConfig("generations", event.target.value)} disabled={Boolean(busy)} /></label>
              <label><span>{t("Action limit")}</span><input type="number" min="1" max="5" value={optimizerConfig.maxActions} onChange={(event) => updateOptimizerConfig("maxActions", event.target.value)} disabled={Boolean(busy)} /></label>
              <label><span>{t("Random seed")}</span><input type="number" value={optimizerConfig.seed} onChange={(event) => updateOptimizerConfig("seed", event.target.value)} disabled={Boolean(busy)} /></label>
            </div>
            {!optimizerValid && <p className="optimizer-error">{t(optimizerErrors[0])}</p>}
            <button className="primary-button" type="button" disabled={Boolean(busy) || !failureSummary || !recoveryReady || !optimizerValid} onClick={runAiRecovery}>{busy === "optimization" ? `${t("Optimizing")} · ${fixed(optimizationJob?.progress?.percent, 0)}%` : t("Find optimal recovery")}</button>
            {busy === "optimization" && optimizationJob?.cancellable && <button className="secondary-button ai-cancel" type="button" onClick={cancelOptimization} disabled={optimizationJob.status === "cancelling"}>{t(optimizationJob.status === "cancelling" ? "Cancelling..." : "Cancel optimization")}</button>}
            {busy === "optimization" && optimizationJob?.progress && <div className="experiment-progress ai-progress"><div><span>{optimizationJob.progress.message || optimizationJob.status}</span><strong>{fixed(optimizationJob.progress.percent, 0)}%</strong></div><progress max="100" value={optimizationJob.progress.percent || 0} /></div>}
            {optimizationResult?.best_candidate && <div className="best-score"><span>{t("Best solution score")}</span><strong>{fixed(optimizationResult.best_candidate.score, 1)}</strong><small>{optimizationResult.unique_evaluated_count} {t("unique candidates evaluated")}</small></div>}
          </article>
        </section>

        <section id="compare" className="compare-workflow">
          <div className="workflow-section-heading"><span>05</span><div><p className="section-label">{t("COMPARE PLANS")}</p><h2>{t("Review the trade-offs")}</h2><p>{t("Compare service, pressure and leakage before choosing a response.")}</p></div></div>
        <div className="analysis-grid">
          <article className="panel comparison-panel"><div className="panel-heading"><div><p className="section-label">{t("DECISION EVIDENCE")}</p><h2>{t("Before / after comparison")}</h2></div></div><MetricComparison failure={failureSummary} recovery={recoverySummary} t={t} /></article>
          <article className="panel chart-panel"><div className="panel-heading"><div><p className="section-label">{t("CONVERGENCE")}</p><h2>{t("GA fitness history")}</h2></div><div className="chart-legend"><span />{t("Best")} <span />{t("Average")}</div></div><FitnessChart history={optimizationResult?.history} t={t} /></article>
        </div>
        <PlanComparison result={optimizationResult} t={t} />

        <section className="panel decision-panel">
          <div><p className="section-label">{t("RECOMMENDED RESPONSE")}</p><h2>{t(optimizationResult?.best_candidate || manualResult ? "Recovery plan ready for review" : "Run a recovery analysis to generate a plan")}</h2><p>{t(optimizationResult?.best_candidate || manualResult ? "The following control actions produced the current recovery indicators." : "AquaTwin-X keeps recommendations explainable by showing every proposed valve operation and its measured impact.")}</p></div>
          <div className="action-list">{bestActions.length === 0 && (optimizationResult?.best_candidate || manualResult) && <p>{t("No valve actions")}</p>}{bestActions.map((action, index) => <div className="action-item" key={`${action.valve_id}-${index}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{t(action.status === "CLOSED" ? "Close" : "Open")} {action.valve_id}</strong><small>{action.link_id ? `${t("on")} ${action.link_id}` : t("virtual isolation valve")}</small></div>)}</div>
        </section>
        </section>
        <div className="research-link"><div><strong>{t("Need benchmark results or past runs?")}</strong><p>{t("Open the research area for batch experiments, analytics and history.")}</p></div><button type="button" onClick={() => navigateTo("research", "research")}>{t("Open research area")} →</button></div>
        </>}

        {screen === "research" && <div className="research-view" id="research">
        <div className="research-heading"><div><p className="section-label">{t("RESEARCH AREA")}</p><h2>{t("Experiments and saved evidence")}</h2><p>{t("Batch experiments are separate from the daily incident workflow.")}</p></div><button type="button" onClick={() => navigateTo("network")}>← {t("Back to workflow")}</button></div>
        <nav className="research-jumps" aria-label={t("Research sections")}><a href="#analytics">{t("Analytics")}</a><a href="#experiments">{t("Batch experiments")}</a><a href="#history">{t("History")}</a></nav>
        <ExperimentAnalytics analytics={analytics} mode={analyticsMode} onModeChange={setAnalyticsMode} loading={analyticsLoading} t={t} />

        <BatchExperiment networkId={networkId} pipes={pipeLinks} runtimeMode={runtime?.effective_mode} t={t} />

        <section className="panel history-panel" id="history">
          <div className="panel-heading">
            <div><p className="section-label">{t("RUN ARCHIVE")}</p><h2>{t("Recent simulations")}</h2></div>
            <button className="text-button" type="button" onClick={refreshHistory}>{t("Refresh")}</button>
          </div>
          <div className="history-filters">
            <label><span>{t("Network")}</span><select value={historyFilters.networkId} onChange={(event) => updateHistoryFilter("networkId", event.target.value)}><option value="all">{t("All networks")}</option>{networks.map((item) => <option value={item.name} key={item.name}>{item.name}</option>)}</select></label>
            <label><span>{t("Run type")}</span><select value={historyFilters.runType} onChange={(event) => updateHistoryFilter("runType", event.target.value)}><option value="all">{t("All run types")}</option><option value="failure">{t("Failure")}</option><option value="manual_recovery">{t("Manual recovery")}</option><option value="optimization">{t("AI recovery")}</option></select></label>
            <label><span>{t("Runtime")}</span><select value={historyFilters.runtimeMode} onChange={(event) => updateHistoryFilter("runtimeMode", event.target.value)}><option value="all">{t("All modes")}</option><option value="real">{t("Real WNTR")}</option><option value="demo">{t("Demo")}</option></select></label>
            <label><span>{t("Archive")}</span><select value={historyFilters.archiveStatus} onChange={(event) => updateHistoryFilter("archiveStatus", event.target.value)}><option value="active">{t("Active runs")}</option><option value="archived">{t("Archived runs")}</option><option value="all">{t("All runs")}</option></select></label>
            <strong>{history.length} {t("matching runs")}</strong>
          </div>
          <div className="history-compare-bar">
            <span><strong>{comparisonIds.length}/2</strong> {t("runs selected for comparison")}</span>
            <div><button type="button" onClick={() => { setComparisonIds([]); setComparisonItems(null); }} disabled={!comparisonIds.length}>{t("Clear")}</button><button type="button" onClick={compareHistory} disabled={comparisonIds.length !== 2 || comparisonBusy}>{t(comparisonBusy ? "Loading..." : "Compare selected")}</button></div>
          </div>
          {history.length ? (
            <div className="history-table">
              <div className="history-row history-row--head"><span>{t("Run")}</span><span>{t("Pipe")}</span><span>{t("Mode")}</span><span>{t("Result")}</span><span>{t("Created")}</span><span>{t("Actions")}</span></div>
              {history.map((item) => (
                <div className={item.archived ? "history-row history-row--archived" : "history-row"} key={item.run_id}>
                  <strong>{t(RUN_LABELS[item.run_type] || item.run_type)}</strong>
                  <span>{item.pipe_id || "-"}</span>
                  <span className={`mode-tag mode-tag--${item.runtime_mode}`}>{item.runtime_mode}</span>
                  <span>{item.summary.score != null ? `${t("Score")} ${fixed(item.summary.score, 1)}` : `${item.summary.maximum_affected_nodes ?? 0} ${t("affected")}`}</span>
                  <span>{new Date(item.created_at).toLocaleString(language === "vi" ? "vi-VN" : "en-US")}</span>
                  <span className="export-links"><button className={comparisonIds.includes(item.run_id) ? "compare-toggle compare-toggle--active" : "compare-toggle"} type="button" onClick={() => toggleHistoryComparison(item.run_id)}>{t(comparisonIds.includes(item.run_id) ? "Selected" : "Compare")}</button><button type="button" onClick={() => openHistory(item.run_id)} disabled={historyBusy === item.run_id}>{t(historyBusy === item.run_id ? "Loading..." : "View")}</button><button className="archive-toggle" type="button" onClick={() => updateHistoryArchive(item)} disabled={historyBusy === item.run_id}>{t(item.archived ? "Restore" : "Archive")}</button><a href={historyDownloadUrl(item.run_id, "html")} target="_blank" rel="noreferrer">{t("Report")}</a><a href={historyDownloadUrl(item.run_id, "json")}>JSON</a><a href={historyDownloadUrl(item.run_id, "csv")}>CSV</a></span>
                </div>
              ))}
            </div>
          ) : <p className="empty-state history-empty">{t("No saved runs match the current filters.")}</p>}
        </section>
        </div>}
      </main>
      {selectedHistory && <HistoryDetail item={selectedHistory} onClose={() => setSelectedHistory(null)} reportUrl={historyDownloadUrl(selectedHistory.run_id, "html")} jsonUrl={historyDownloadUrl(selectedHistory.run_id, "json")} csvUrl={historyDownloadUrl(selectedHistory.run_id, "csv")} t={t} language={language} />}
      {comparisonItems && <HistoryComparison items={comparisonItems} onClose={() => setComparisonItems(null)} t={t} />}
    </div>
  );
}

export default App;
