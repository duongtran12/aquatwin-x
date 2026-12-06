const number = (value, digits = 1) => value == null ? "—" : Number(value).toFixed(digits);
const actionIds = (candidate) => (candidate?.actions || []).map((action) => action.valve_id).sort().join("|");
const COMPONENTS = [
  ["service", "Service availability"],
  ["pressure", "Pressure compliance"],
  ["leakage", "Leakage control"],
  ["affected_nodes", "Affected area"],
  ["actions", "Valve operations"],
];

export default function PlanComparison({ result, t }) {
  if (!result) return null;
  const ranking = result.ranking || [];
  const baseline = result.isolation_baseline;
  const best = ranking[0] || result.best_candidate;
  const baselineIsBest = baseline && actionIds(best) === actionIds(baseline);
  const comparison = !baselineIsBest && baseline?.feasible && baseline?.score != null ? baseline : ranking[1];
  const componentDifference = comparison && best?.objective?.components && comparison.objective?.components
    ? COMPONENTS.map(([key, label]) => ({ key, label, difference: (best.objective.components[key] - comparison.objective.components[key]) * (result.weights?.[key] || 0) * 100 }))
      .sort((a, b) => b.difference - a.difference)
    : [];
  const advantages = componentDifference.filter((item) => item.difference > 0.001);
  const tradeoffs = componentDifference.filter((item) => item.difference < -0.001);
  const closureHour = result.scenario?.closure_time / 3600;
  const repairHour = result.scenario?.repair_time / 3600;
  const baselineValveCount = baseline?.actions?.length || 0;
  const candidates = ranking.map((candidate, index) => ({ candidate, label: `${t("Plan")} ${index + 1}`, key: `rank-${index}` }));
  if (baseline && !ranking.some((candidate) => actionIds(candidate) === actionIds(baseline))) {
    candidates.push({ candidate: baseline, label: t("Basic isolation"), key: "baseline" });
  }

  return <section className="panel plan-comparison">
    <div className="panel-heading"><div><p className="section-label">{t("PLAN RANKING")}</p><h2>{t("Evaluated recovery options")}</h2></div><span>{ranking.length} {t("ranked plans")}</span></div>
    <p className="plan-note">{t("The score ranks simulated options, not a certified field instruction.")} {t("Valves close at the configured time and reopen after the last repair on their pipe.")}</p>
    {result.evaluation_budget_exhausted && <p className="plan-note plan-note--warning">{t("The simulation budget was reached; the best option may not be the global optimum.")}</p>}
    {!best && <p>{t("No option passed the safety checks. Review valve locations and the scenario.")}</p>}
    {best && <div className="plan-explanation">
      <strong>{t("Why the first plan ranks highest")}</strong>
      <p>{comparison?.score != null
        ? `${t("It scores")} ${number(best.score - comparison.score, 1)} ${t("points above")} ${comparison === baseline ? t("basic isolation") : t("the next option")}.`
        : t("It has the highest score among feasible options evaluated by GA.")}</p>
      {baselineIsBest && <p>{t("This plan is the isolation baseline for all failed pipes.")}</p>}
      {advantages.length > 0 && <p>{t("Main advantages")}: {advantages.slice(0, 2).map((item) => t(item.label)).join(", ")}.</p>}
      {tradeoffs.length > 0 && <p>{t("Trade-offs")}: {tradeoffs.map((item) => t(item.label)).join(", ")}.</p>}
      <small>{t("Score weights")}: {COMPONENTS.map(([key, label]) => `${t(label)} ${number((result.weights?.[key] || 0) * 100, 0)}%`).join(" · ")}</small>
    </div>}
    <div className="plan-table-wrap"><table className="plan-table"><thead><tr>
      <th>{t("Plan")}</th><th>{t("Score")}</th><th>{t("Valves / time")}</th><th>{t("Water lost")}</th><th>{t("Minimum pressure")}</th><th>{t("Minimum service")}</th><th>{t("Affected area")}</th>
    </tr></thead><tbody>{candidates.map(({ candidate, label, key }) => <tr key={key}>
      <td><strong>{label}</strong>{baseline && actionIds(candidate) === actionIds(baseline) && <small>{t("Basic isolation")}</small>}<small>{candidate.actions?.map((action) => action.valve_id).join(", ") || t("No valve actions")}</small>{!candidate.feasible && <small className="plan-unsafe">{t("Safety check failed")}: {candidate.safety_violations?.join("; ") || candidate.error}</small>}</td>
      <td>{number(candidate.score, 1)}</td>
      <td>{candidate.actions?.length || 0}<small>{candidate.actions?.length && Number.isFinite(closureHour) ? `${t("Close at")} ${number(closureHour)} h · ${t("Reopen by")} ${number(candidate.applied_actions?.length ? Math.max(...candidate.applied_actions.map((action) => Number(action.restore_time_seconds) / 3600)) : repairHour)} h` : "—"}</small>{candidate.applied_actions?.map((action) => <small key={action.valve_id}>{action.valve_id}: {number(action.restore_time_seconds / 3600)} h</small>)}</td>
      <td>{number(candidate.summary?.total_leakage_volume, 2)} m³</td>
      <td>{number(candidate.impact?.minimum_pressure_m, 1)} m</td>
      <td>{candidate.summary?.minimum_service_availability == null ? "—" : `${number(candidate.summary.minimum_service_availability * 100, 1)}%`}</td>
      <td>{candidate.summary?.affected_node_ids?.length ?? candidate.summary?.maximum_affected_nodes ?? "—"}<small>{candidate.impact?.affected_node_ids?.length ? candidate.impact.affected_node_ids.join(", ") : t("No affected nodes listed")}</small></td>
    </tr>)}</tbody></table></div>
    {baseline && !result.baseline_within_action_limit && <p className="plan-note">{t("Basic isolation uses")} {baselineValveCount} {t("valves and is shown as a reference outside the selected action limit.")}</p>}
    <p className="plan-note">{t("Safety checks reject simulations that fail or leave every consumer without a source or delivered water. Other service and pressure impacts remain visible for comparison.")}</p>
  </section>;
}
