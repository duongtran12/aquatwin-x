from typing import Any


def safe_ratio(value: float, reference: float) -> float:
    if reference <= 0:
        return 1.0 if value >= reference else 0.0
    return max(0.0, min(value / reference, 1.0))


def summarize_failure_steps(time_steps: list[dict[str, Any]]) -> dict[str, Any]:
    if not time_steps:
        return {
            "minimum_service_availability": 0.0,
            "maximum_pressure_violations": 0,
            "maximum_affected_nodes": 0,
            "peak_leak_flowrate": 0.0,
            "total_leakage_volume": 0.0,
            "leaks": [],
        }

    total_leakage_volume = 0.0
    for index in range(1, len(time_steps)):
        previous = time_steps[index - 1]
        current = time_steps[index]
        elapsed = current["time_seconds"] - previous["time_seconds"]
        previous_flow = previous["metrics"]["leak_flowrate"] or 0.0
        total_leakage_volume += previous_flow * elapsed

    metrics = [step["metrics"] for step in time_steps]
    nodes_with_flags = [node for step in time_steps for node in step.get("nodes", []) if "affected" in node]
    leak_summaries: dict[str, dict[str, Any]] = {}
    for step in time_steps:
        for leak in step.get("leaks", []):
            entry = leak_summaries.setdefault(leak["leak_id"], {
                "leak_id": leak["leak_id"], "pipe_id": leak["pipe_id"],
                "position_percent": leak["position_percent"], "node_id": leak["node_id"],
                "peak_leak_flowrate": 0.0, "total_leakage_volume": 0.0,
            })
            entry["peak_leak_flowrate"] = max(entry["peak_leak_flowrate"], leak["flowrate"] or 0.0)
            entry["total_leakage_volume"] += leak["leakage_volume_interval"] or 0.0
    summary = {
        "minimum_service_availability": min(
            metric["service_availability"] for metric in metrics
        ),
        "maximum_pressure_violations": max(
            metric["pressure_violations"] for metric in metrics
        ),
        "maximum_affected_nodes": max(metric["affected_nodes"] for metric in metrics),
        "peak_leak_flowrate": max(metric["leak_flowrate"] or 0.0 for metric in metrics),
        "total_leakage_volume": total_leakage_volume,
        "leaks": list(leak_summaries.values()),
    }
    if nodes_with_flags:
        summary["affected_node_ids"] = sorted({node["id"] for node in nodes_with_flags if node["affected"]})
        summary["pressure_violation_node_ids"] = sorted({node["id"] for node in nodes_with_flags if node["pressure_violation"]})
    return summary


def add_stage_metrics(time_steps: list[dict[str, Any]], scenario: Any, has_actions: bool = False) -> dict[str, Any]:
    """Label sampled states and integrate each interval using its starting flow."""
    names = ("normal", "undetected", "detected", "isolated", "awaiting_repair", "repaired")
    stages: dict[str, dict[str, Any]] = {}
    for index, step in enumerate(time_steps):
        time = step["time_seconds"]
        if time < scenario.start_time:
            stage = "normal"
        elif time < scenario.detection:
            stage = "undetected"
        elif time < scenario.closure:
            stage = "detected"
        elif time < scenario.repair:
            stage = "isolated" if has_actions else "awaiting_repair"
        else:
            stage = "repaired"
        step["stage"] = stage
        entry = stages.setdefault(stage, {
            "start_time_seconds": time,
            "end_time_seconds": time,
            "minimum_service_availability": 1.0,
            "total_leakage_volume": 0.0,
        })
        entry["end_time_seconds"] = time
        entry["minimum_service_availability"] = min(
            entry["minimum_service_availability"], step["metrics"]["service_availability"]
        )
        if index + 1 < len(time_steps):
            following = time_steps[index + 1]["time_seconds"]
            entry["end_time_seconds"] = following
            entry["total_leakage_volume"] += (step["metrics"]["leak_flowrate"] or 0.0) * (following - time)
    return {name: stages[name] for name in names if name in stages}

