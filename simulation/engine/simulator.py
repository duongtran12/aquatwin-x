import math
from hashlib import sha256
from pathlib import Path
from typing import Any

from simulation.engine.inp_inspector import inspect_inp
from simulation.engine.metrics import add_stage_metrics, safe_ratio, summarize_failure_steps
from simulation.engine.scenario import LeakPoint, LeakScenario
from simulation.engine.topology import analyze_connectivity
from simulation.engine.valves import RecoveryAction, ValveRegistry, validate_actions


def _number(value: Any) -> float | None:
    number = float(value)
    return number if math.isfinite(number) else None


def _load_wntr() -> Any:
    try:
        import wntr
    except ModuleNotFoundError as exc:
        raise RuntimeError(
            "WNTR is not installed. Run: pip install -r backend/requirements.txt"
        ) from exc
    except ImportError as exc:
        raise RuntimeError(
            "WNTR is installed but could not load a native dependency. "
            "Check the original DLL or application-control error."
        ) from exc
    return wntr


def get_wntr_status() -> dict[str, Any]:
    try:
        wntr = _load_wntr()
    except RuntimeError as exc:
        return {"available": False, "version": None, "error": str(exc)}
    return {
        "available": True,
        "version": getattr(wntr, "__version__", "unknown"),
        "error": None,
    }


class HydraulicConvergenceError(RuntimeError):
    """WNTR could not produce a complete hydraulic timeline."""


def _run_wntr(network: Any, wntr: Any, phase: str) -> Any:
    try:
        results = wntr.sim.WNTRSimulator(network).run_sim()
    except RuntimeError as exc:
        if "converg" not in str(exc).lower() and "maximum number of trials" not in str(exc).lower():
            raise
        raise HydraulicConvergenceError(f"WNTR không hội tụ ở giai đoạn {phase}: {exc}") from exc
    if results.error_code is not None:
        raise HydraulicConvergenceError(
            f"WNTR không hội tụ ở giai đoạn {phase} (mã lỗi {results.error_code}). "
            "Kiểm tra kết nối mạng, nhu cầu, thông số ống/van và thời điểm sự cố."
        )
    expected_end = int(network.options.time.duration)
    times = results.node["pressure"].index
    if len(times) == 0 or int(times[-1]) < expected_end:
        raise HydraulicConvergenceError(
            f"WNTR trả thiếu kết quả ở giai đoạn {phase}: "
            f"chỉ đến {int(times[-1]) if len(times) else 'không có bước nào'}s / {expected_end}s."
        )
    return results


def _network_elements(network: Any) -> dict[str, list[dict[str, Any]]]:
    nodes = []
    for node_name, node in network.nodes():
        x, y = node.coordinates
        node_payload: dict[str, Any] = {
            "id": node_name,
            "type": node.__class__.__name__.lower(),
            "x": _number(x),
            "y": _number(y),
        }
        for attribute in ("elevation", "base_head", "init_level"):
            if hasattr(node, attribute):
                node_payload[attribute] = _number(getattr(node, attribute))
        if hasattr(node, "base_demand"):
            node_payload["base_demand"] = _number(node.base_demand)
        nodes.append(node_payload)

    links = []
    for link_name, link in network.links():
        link_payload: dict[str, Any] = {
            "id": link_name,
            "type": link.__class__.__name__.lower(),
            "source": link.start_node_name,
            "target": link.end_node_name,
        }
        for attribute in ("length", "diameter", "roughness"):
            if hasattr(link, attribute):
                link_payload[attribute] = _number(getattr(link, attribute))
        links.append(link_payload)

    return {"nodes": nodes, "links": links}


def read_wntr_elements(network_path: str | Path) -> dict[str, list[dict[str, Any]]]:
    """Return EPANET elements in WNTR's SI units for the web map."""
    wntr = _load_wntr()
    return _network_elements(wntr.network.WaterNetworkModel(str(network_path)))


def run_baseline(network_path: str | Path) -> dict[str, Any]:
    path = Path(network_path).resolve()
    source = inspect_inp(path)
    wntr = _load_wntr()
    network = wntr.network.WaterNetworkModel(str(path))

    network.options.hydraulic.demand_model = "PDD"
    results = _run_wntr(network, wntr, "mạng bình thường")

    pressure = results.node["pressure"]
    demand = results.node["demand"]
    flowrate = results.link["flowrate"]
    velocity = results.link.get("velocity")
    status = results.link.get("status")
    junction_names = network.junction_name_list

    time_steps = []
    for time_seconds in pressure.index:
        node_values = [
            {
                "id": node_name,
                "pressure": _number(pressure.at[time_seconds, node_name]),
                "demand": _number(demand.at[time_seconds, node_name]),
            }
            for node_name in network.node_name_list
        ]
        link_values = []
        for link_name in network.link_name_list:
            payload = {
                "id": link_name,
                "flowrate": _number(flowrate.at[time_seconds, link_name]),
            }
            if velocity is not None:
                payload["velocity"] = _number(velocity.at[time_seconds, link_name])
            if status is not None:
                payload["status"] = _number(status.at[time_seconds, link_name])
            link_values.append(payload)

        junction_pressures = pressure.loc[time_seconds, junction_names]
        time_steps.append(
            {
                "time_seconds": int(time_seconds),
                "metrics": {
                    "minimum_pressure": _number(junction_pressures.min()),
                    "average_pressure": _number(junction_pressures.mean()),
                    "delivered_demand": _number(
                        demand.loc[time_seconds, junction_names].sum()
                    ),
                },
                "nodes": node_values,
                "links": link_values,
            }
        )

    return {
        "scenario": "baseline",
        "network": source.to_dict(),
        "elements": _network_elements(network),
        "time_steps": time_steps,
    }


def _add_pipe_leak(network: Any, wntr: Any, scenario: LeakScenario) -> tuple[Any, str]:
    scenario.require_single_leak_simulation()
    if scenario.pipe_id not in network.pipe_name_list:
        raise ValueError(f"Không tìm thấy pipe_id '{scenario.pipe_id}' trong mạng")
    if scenario.repair > network.options.time.duration:
        raise ValueError("repair_time vượt quá thời lượng mô phỏng của mạng")

    leak_node_name = f"{scenario.pipe_id}_LEAK_NODE"
    leak_pipe_name = f"{scenario.pipe_id}_LEAK_SEGMENT"
    network = wntr.morph.split_pipe(
        network,
        scenario.pipe_id,
        leak_pipe_name,
        leak_node_name,
        split_at_point=scenario.split_position,
        return_copy=True,
    )
    leak_node = network.get_node(leak_node_name)
    leak_node.add_leak(
        network,
        area=scenario.leak_area,
        discharge_coeff=scenario.discharge_coefficient,
        start_time=scenario.start_time,
        end_time=scenario.repair,
    )
    return network, leak_node_name


def _add_pipe_leaks(network: Any, wntr: Any, scenario: LeakScenario) -> tuple[Any, dict[str, str]]:
    """Place every leak in one hydraulic model, preserving original pipe coordinates."""
    if len(scenario.leaks) == 1 and 5 <= scenario.leaks[0].position_percent <= 95:
        network, node_id = _add_pipe_leak(network, wntr, scenario)
        return network, {scenario.leaks[0].leak_id: node_id}

    original_pipes = set(network.pipe_name_list)
    endpoints = {
        pipe_id: (network.get_link(pipe_id).start_node_name, network.get_link(pipe_id).end_node_name)
        for pipe_id in {leak.pipe_id for leak in scenario.leaks}
        if pipe_id in original_pipes
    }
    missing = sorted({leak.pipe_id for leak in scenario.leaks} - original_pipes)
    if missing:
        raise ValueError(f"Không tìm thấy ống trong mạng: {', '.join(missing)}")
    if any(leak.repair_time > network.options.time.duration for leak in scenario.leaks):
        raise ValueError("Giờ sửa điểm rò vượt quá thời lượng mô phỏng")

    leak_nodes: dict[str, str] = {}
    occupied_endpoint_nodes: set[str] = set()
    by_pipe: dict[str, list[LeakPoint]] = {}
    for leak in scenario.leaks:
        by_pipe.setdefault(leak.pipe_id, []).append(leak)

    for pipe_id in sorted(by_pipe):
        remaining_link = pipe_id
        previous_position = 0.0
        for leak in sorted(by_pipe[pipe_id], key=lambda item: item.position_percent):
            position = leak.position_percent
            if position in (0, 100):
                node_id = endpoints[pipe_id][0 if position == 0 else 1]
                if not hasattr(network.get_node(node_id), "add_leak"):
                    raise ValueError(f"Nút đầu/cuối '{node_id}' không hỗ trợ rò trực tiếp; chọn vị trí bên trong ống '{pipe_id}'")
                if node_id in occupied_endpoint_nodes:
                    raise ValueError(f"Nhiều điểm rò cùng nút đầu/cuối '{node_id}' chưa được hỗ trợ")
                occupied_endpoint_nodes.add(node_id)
            else:
                digest = sha256(leak.leak_id.encode("utf-8")).hexdigest()[:16]
                node_id = f"AQX_LEAK_{digest}"
                next_link = f"AQX_SEG_{digest}"
                if node_id in network.node_name_list or next_link in network.link_name_list:
                    raise ValueError(f"ID nội bộ điểm rò '{leak.leak_id}' trùng phần tử mạng")
                relative_position = (position - previous_position) / (100 - previous_position)
                network = wntr.morph.split_pipe(
                    network, remaining_link, next_link, node_id,
                    split_at_point=relative_position, return_copy=False,
                )
                remaining_link = next_link
                previous_position = position
            network.get_node(node_id).add_leak(
                network, area=leak.area,
                discharge_coeff=scenario.discharge_coefficient,
                start_time=leak.start_time, end_time=leak.repair_time,
            )
            leak_nodes[leak.leak_id] = node_id
    return network, leak_nodes


def _build_impact_steps(
    baseline_network: Any,
    baseline_results: Any,
    state_network: Any,
    state_results: Any,
    leak_nodes: dict[str, str],
    scenario: LeakScenario,
) -> list[dict[str, Any]]:
    baseline_pressure = baseline_results.node["pressure"]
    baseline_demand = baseline_results.node["demand"]
    state_pressure = state_results.node["pressure"]
    state_demand = state_results.node["demand"]
    leak_demand = state_results.node.get("leak_demand")
    state_flowrate = state_results.link["flowrate"]
    state_velocity = state_results.link.get("velocity")
    state_status = state_results.link.get("status")
    junction_names = baseline_network.junction_name_list
    required_pressure = float(state_network.options.hydraulic.required_pressure)

    time_steps = []
    cumulative_by_leak = {leak.leak_id: 0.0 for leak in scenario.leaks}
    sample_times = list(baseline_pressure.index)
    for sample_index, time_seconds in enumerate(sample_times):
        interval_seconds = int(sample_times[sample_index + 1] - time_seconds) if sample_index + 1 < len(sample_times) else 0
        baseline_delivered = float(
            baseline_demand.loc[time_seconds, junction_names].sum()
        )
        state_delivered = float(
            state_demand.loc[time_seconds, junction_names].sum()
        )
        node_values = []
        pressure_violations = 0
        affected_nodes = 0

        for node_name in junction_names:
            normal_pressure = float(baseline_pressure.at[time_seconds, node_name])
            current_pressure = float(state_pressure.at[time_seconds, node_name])
            pressure_change = current_pressure - normal_pressure
            if current_pressure < required_pressure:
                pressure_violations += 1
            if normal_pressure - current_pressure >= scenario.pressure_drop_threshold:
                affected_nodes += 1
            node_values.append(
                {
                    "id": node_name,
                    "baseline_pressure": _number(normal_pressure),
                    "state_pressure": _number(current_pressure),
                    "pressure_change": _number(pressure_change),
                    "pressure_violation": current_pressure < required_pressure,
                    "affected": normal_pressure - current_pressure >= scenario.pressure_drop_threshold,
                    "state_demand": _number(
                        state_demand.at[time_seconds, node_name]
                    ),
                }
            )

        leak_values = []
        for leak in scenario.leaks:
            node_id = leak_nodes[leak.leak_id]
            flowrate = max(0.0, float(leak_demand.at[time_seconds, node_id])) if leak_demand is not None else 0.0
            interval_volume = flowrate * interval_seconds
            leak_values.append({
                "leak_id": leak.leak_id, "pipe_id": leak.pipe_id,
                "position_percent": leak.position_percent, "node_id": node_id,
                "flowrate": _number(flowrate),
                "leakage_volume_interval": _number(interval_volume),
                "cumulative_leakage_volume": _number(cumulative_by_leak[leak.leak_id]),
            })
            cumulative_by_leak[leak.leak_id] += interval_volume
            node_payload = next((item for item in node_values if item["id"] == node_id), None)
            if node_payload is None:
                node_payload = {
                    "id": node_id,
                    "state_pressure": _number(state_pressure.at[time_seconds, node_id]),
                    "state_demand": _number(state_demand.at[time_seconds, node_id]),
                }
                node_values.append(node_payload)
            node_payload["leak_id"] = leak.leak_id
            node_payload["leak_flowrate"] = _number(flowrate)
        current_leak_flow = sum(value["flowrate"] or 0.0 for value in leak_values)

        time_steps.append(
            {
                "time_seconds": int(time_seconds),
                "metrics": {
                    "service_availability": safe_ratio(
                        state_delivered,
                        baseline_delivered,
                    ),
                    "baseline_delivered_demand": _number(baseline_delivered),
                    "delivered_demand": _number(state_delivered),
                    "minimum_pressure": _number(
                        state_pressure.loc[time_seconds, junction_names].min()
                    ),
                    "pressure_violations": pressure_violations,
                    "affected_nodes": affected_nodes,
                    "leak_flowrate": _number(current_leak_flow),
                    "leakage_volume_interval": _number(sum(value["leakage_volume_interval"] or 0.0 for value in leak_values)),
                    "cumulative_leakage_volume": _number(sum(value["cumulative_leakage_volume"] or 0.0 for value in leak_values)),
                },
                "leaks": leak_values,
                "nodes": node_values,
                "links": [
                    {
                        "id": link_name,
                        "flowrate": _number(
                            state_flowrate.at[time_seconds, link_name]
                        ),
                        "velocity": _number(state_velocity.at[time_seconds, link_name]) if state_velocity is not None else None,
                        "status": _number(state_status.at[time_seconds, link_name]) if state_status is not None else None,
                    }
                    for link_name in state_network.link_name_list
                ],
            }
        )
    return time_steps


def _new_pdd_network(wntr: Any, path: Path, scenario: LeakScenario | None = None) -> Any:
    network = wntr.network.WaterNetworkModel(str(path))
    network.options.hydraulic.demand_model = "PDD"
    if scenario is not None:
        network.options.time.report_start = 0
        if scenario.duration_seconds is not None:
            network.options.time.duration = scenario.duration_seconds
        if scenario.time_step_seconds is not None:
            network.options.time.hydraulic_timestep = scenario.time_step_seconds
            network.options.time.report_timestep = scenario.time_step_seconds
        if scenario.repair > network.options.time.duration:
            raise ValueError("repair_time vượt quá thời lượng mô phỏng của mạng")
    return network


def run_failure(
    network_path: str | Path,
    scenario: LeakScenario,
) -> dict[str, Any]:
    path = Path(network_path).resolve()
    source = inspect_inp(path)
    wntr = _load_wntr()

    baseline_network = _new_pdd_network(wntr, path, scenario)
    baseline_results = _run_wntr(baseline_network, wntr, "mạng bình thường")

    failure_network = _new_pdd_network(wntr, path, scenario)
    failure_network, leak_nodes = _add_pipe_leaks(
        failure_network,
        wntr,
        scenario,
    )
    failure_results = _run_wntr(failure_network, wntr, "mạng sự cố")
    time_steps = _build_impact_steps(
        baseline_network,
        baseline_results,
        failure_network,
        failure_results,
        leak_nodes,
        scenario,
    )

    stages = add_stage_metrics(time_steps, scenario)
    return {
        "scenario": "pipe_leak",
        "configuration": scenario.to_dict(),
        "network": source.to_dict(),
        "leak_node_id": next(iter(leak_nodes.values())) if len(leak_nodes) == 1 else None,
        "leak_node_ids": leak_nodes,
        "leak_points": [
            {**leak.to_dict(), "node_id": leak_nodes[leak.leak_id]}
            for leak in scenario.leaks
        ],
        "required_pressure": float(failure_network.options.hydraulic.required_pressure),
        "elements": _network_elements(failure_network),
        "summary": summarize_failure_steps(time_steps),
        "stages": stages,
        "time_steps": time_steps,
    }


def _apply_recovery_actions(
    network: Any,
    wntr: Any,
    registry: ValveRegistry,
    actions: list[RecoveryAction],
    scenario: LeakScenario,
    end_segments: dict[str, str],
) -> list[dict[str, Any]]:
    validate_actions(registry, actions)
    applied_actions = []
    pipe_repair_times = {
        pipe_id: max(leak.repair_time for leak in scenario.leaks if leak.pipe_id == pipe_id)
        for pipe_id in {leak.pipe_id for leak in scenario.leaks}
    }

    for index, action in enumerate(actions):
        valve = registry.get(action.valve_id)
        link_id = end_segments.get(valve.link_id, valve.link_id) if valve.endpoint == "end" else valve.link_id
        if link_id not in network.link_name_list:
            raise ValueError(f"Không tìm thấy link '{link_id}' để thao tác van")
        link = network.get_link(link_id)
        initial_status = link.initial_status
        restore_time = pipe_repair_times.get(valve.link_id, scenario.repair)
        target_status = wntr.network.LinkStatus.Closed if action.status == "CLOSED" else wntr.network.LinkStatus.Open
        for label, when, status in (("act", scenario.closure, target_status), ("restore", restore_time, initial_status)):
            condition = wntr.network.controls.SimTimeCondition(network, ">=", when)
            operation = wntr.network.controls.ControlAction(link, "status", status)
            network.add_control(f"recovery_{index}_{label}", wntr.network.controls.Control(condition, operation))
        applied_actions.append(
            {
                "valve_id": action.valve_id,
                "link_id": link_id,
                "status": action.status,
                "closure_time_seconds": scenario.closure,
                "restore_time_seconds": restore_time,
            }
        )

    return applied_actions


def _end_segment_links(
    baseline_network: Any,
    split_network: Any,
    scenario: LeakScenario,
    leak_nodes: dict[str, str],
) -> dict[str, str]:
    """Resolve each failed pipe's original end to its final split segment."""
    end_segments = {}
    for pipe_id in {leak.pipe_id for leak in scenario.leaks}:
        interior = [leak for leak in scenario.leaks if leak.pipe_id == pipe_id and 0 < leak.position_percent < 100]
        if not interior:
            end_segments[pipe_id] = pipe_id
            continue
        last_node = leak_nodes[max(interior, key=lambda leak: leak.position_percent).leak_id]
        original_end = baseline_network.get_link(pipe_id).end_node_name
        matches = [
            link_id for link_id, link in split_network.pipes()
            if link.start_node_name == last_node and link.end_node_name == original_end
        ]
        if len(matches) != 1:
            raise ValueError(f"Không xác định được đoạn cuối của ống '{pipe_id}' sau khi tách")
        end_segments[pipe_id] = matches[0]
    return end_segments


class RecoveryEvaluator:
    def __init__(
        self,
        network_path: str | Path,
        scenario: LeakScenario,
        registry: ValveRegistry,
    ) -> None:
        self.path = Path(network_path).resolve()
        self.source = inspect_inp(self.path)
        self.scenario = scenario
        self.registry = registry
        if registry.network_name != self.source.name:
            raise ValueError("Danh sách van không thuộc mạng đang mô phỏng")

        self.wntr = _load_wntr()
        self.baseline_network = _new_pdd_network(self.wntr, self.path, scenario)
        self.baseline_results = _run_wntr(self.baseline_network, self.wntr, "mạng bình thường")

        failure_network = _new_pdd_network(self.wntr, self.path, scenario)
        failure_network, failure_leak_nodes = _add_pipe_leaks(
            failure_network,
            self.wntr,
            scenario,
        )
        failure_results = _run_wntr(failure_network, self.wntr, "mạng sự cố")
        self.failure_steps = _build_impact_steps(
            self.baseline_network,
            self.baseline_results,
            failure_network,
            failure_results,
            failure_leak_nodes,
            scenario,
        )
        self.failure_summary = summarize_failure_steps(self.failure_steps)
        self.failure_stages = add_stage_metrics(self.failure_steps, scenario)

    def evaluate(
        self,
        actions: list[RecoveryAction],
        include_time_steps: bool = True,
    ) -> dict[str, Any]:
        recovery_network = _new_pdd_network(self.wntr, self.path, self.scenario)
        recovery_network, recovery_leak_nodes = _add_pipe_leaks(
            recovery_network,
            self.wntr,
            self.scenario,
        )
        applied_actions = _apply_recovery_actions(
            recovery_network,
            self.wntr,
            self.registry,
            actions,
            self.scenario,
            _end_segment_links(self.baseline_network, recovery_network, self.scenario, recovery_leak_nodes),
        )
        recovery_results = _run_wntr(recovery_network, self.wntr, "phục hồi")
        recovery_steps = _build_impact_steps(
            self.baseline_network,
            self.baseline_results,
            recovery_network,
            recovery_results,
            recovery_leak_nodes,
            self.scenario,
        )

        recovery_summary = summarize_failure_steps(recovery_steps)
        recovery_stages = add_stage_metrics(recovery_steps, self.scenario, bool(actions))
        topology = analyze_connectivity(self.path, self.registry, actions)
        incident_steps = [
            step for step in recovery_steps
            if self.scenario.start_time <= step["time_seconds"] < self.scenario.repair
        ]
        post_closure_steps = [
            step for step in incident_steps
            if step["time_seconds"] >= self.scenario.closure
        ]
        affected_node_ids = sorted({
            node["id"] for step in incident_steps for node in step["nodes"]
            if node["id"] in self.baseline_network.junction_name_list
            and node["baseline_pressure"] - node["state_pressure"] >= self.scenario.pressure_drop_threshold
        })
        result = {
            "scenario": "manual_recovery",
            "configuration": self.scenario.to_dict(),
            "network": self.source.to_dict(),
            "elements": _network_elements(recovery_network),
            "leak_node_ids": recovery_leak_nodes,
            "required_pressure": float(recovery_network.options.hydraulic.required_pressure),
            "actions": applied_actions,
            "topology": topology,
            "impact": {
                "affected_node_ids": affected_node_ids,
                "isolated_node_ids": topology["isolated_nodes"],
                "minimum_pressure_m": min(
                    (step["metrics"]["minimum_pressure"] for step in incident_steps),
                    default=None,
                ),
                "minimum_post_closure_service": min(
                    (step["metrics"]["service_availability"] for step in post_closure_steps),
                    default=None,
                ),
            },
            "failure": {"summary": self.failure_summary, "stages": self.failure_stages},
            "recovery": {"summary": recovery_summary, "stages": recovery_stages},
            "improvement": {
                "service_availability_gain": (
                    recovery_summary["minimum_service_availability"]
                    - self.failure_summary["minimum_service_availability"]
                ),
                "pressure_violations_reduced": (
                    self.failure_summary["maximum_pressure_violations"]
                    - recovery_summary["maximum_pressure_violations"]
                ),
                "affected_nodes_reduced": (
                    self.failure_summary["maximum_affected_nodes"]
                    - recovery_summary["maximum_affected_nodes"]
                ),
                "leakage_volume_reduced": (
                    self.failure_summary["total_leakage_volume"]
                    - recovery_summary["total_leakage_volume"]
                ),
            },
        }
        if include_time_steps:
            result["failure"]["time_steps"] = self.failure_steps
            result["recovery"]["time_steps"] = recovery_steps
        return result


def run_manual_recovery(
    network_path: str | Path,
    scenario: LeakScenario,
    registry: ValveRegistry,
    actions: list[RecoveryAction],
) -> dict[str, Any]:
    evaluator = RecoveryEvaluator(network_path, scenario, registry)
    return evaluator.evaluate(actions)

