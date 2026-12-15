"""Time-aligned PDD results for confirmed leaks and planned service interruptions."""
from collections import Counter, defaultdict
from math import isfinite
from time import perf_counter

import numpy as np

from simulation.engine.isolation import SupplyGraph, flood
from simulation.engine.simulator import _load_wntr, _network_elements
from .config import REQUIRED_M, STEP
from .hydraulics import add_leak, network, readings, solve

EPS = 1e-9
AFFECTED = {"out", "weak", "short"}


def classify(requested, delivered, pressure, connected):
    if any(v is None or not isfinite(v) for v in (requested, delivered, pressure)):
        return "unknown"
    if requested <= EPS:
        return "monitor"
    if not connected and delivered > EPS:
        return "unknown"
    if delivered <= EPS:
        return "out"
    if pressure < REQUIRED_M - 1e-5:
        return "weak"
    if delivered + max(EPS, requested * .001) < requested:
        return "short"
    return "ok"


def apply_controls(net, case, split):
    wntr = _load_wntr()
    controls = wntr.network.controls
    targets = {}
    for action in case["isolation"]["actions"]:
        link = action["link_id"]
        if split and link == case["pipe_id"] and action["endpoint"] == "end":
            link += "_LEAK_SEGMENT"
        targets[action["valve_id"]] = link
    opened = set(case.get("open_links", []))
    for i, link_id in enumerate(sorted(set(targets.values()))):
        link = net.get_link(link_id)
        desired = wntr.network.LinkStatus.Open if link_id in opened else wntr.network.LinkStatus.Closed
        for t, status in [(case["planned_start"], desired),
                          (case["planned_end"], link.initial_status)]:
            trigger = controls.SimTimeCondition(net, "=", t)
            operation = controls.ControlAction(link, "status", status)
            net.add_control(f"ltown_{i}_{t}", controls.Control(trigger, operation))
    return targets


def reachable_nodes(graph, closed):
    edges = defaultdict(list)
    for link, (a, b) in graph.links.items():
        if link not in closed:
            edges[a].append((b, None))
            if link not in graph.directed:
                edges[b].append((a, None))
    return set(flood(edges, graph.sources, set()))


def frames_for(net, result, nodes, case, leak_node, controls):
    graph = SupplyGraph.from_network(net)
    node_names = list(nodes)
    links = list(graph.links)
    reached = {}
    frames = []
    pressure = result.node["pressure"][node_names].to_numpy()
    delivered = result.node["demand"][node_names].to_numpy()
    flows = result.link["flowrate"][links].to_numpy()
    statuses = result.link["status"][links].to_numpy()
    if not np.isfinite(flows).all() or not np.isfinite(statuses).all():
        raise ValueError("Missing link observations")
    for i, when in enumerate(result.node["pressure"].index):
        t = int(when)
        closed = frozenset(link for link, status in zip(links, statuses[i]) if not status)
        if closed not in reached:
            reached[closed] = reachable_nodes(graph, closed)
        connected = reached[closed]
        isolated = case["planned_start"] <= t < case["planned_end"]
        leak = float(result.node["leak_demand"].at[when, leak_node]) if leak_node else 0.
        if controls:
            for key in set(controls.values()):
                expected_closed = key not in case.get("open_links", []) if isolated else key in graph.closed
                if (key in closed) != expected_closed:
                    raise ValueError(f"Valve control mismatch at {key}, t={t}")
            if isolated and leak_node and (leak_node in connected or abs(leak) > EPS):
                raise ValueError(f"Leak remains supplied at t={t}")
            if isolated and not leak_node:
                a, b = graph.links[case["pipe_id"]]
                by_end = {a["endpoint"] for a in case["isolation"]["actions"]
                          if a["link_id"] == case["pipe_id"] and a["status"] == "CLOSED"}
                if ("start" not in by_end and a in connected) or (
                        "end" not in by_end and b in connected and case["pipe_id"] not in graph.directed):
                    raise ValueError(f"Pipe remains supplied at t={t}")
        state = {}
        counts = Counter()
        for j, node in enumerate(node_names):
            requested = nodes[node].demand_timeseries_list.at(t, multiplier=net.options.hydraulic.demand_multiplier)
            available = node in connected
            p, d = float(pressure[i, j]), float(delivered[i, j])
            label = classify(requested, d, p, available)
            counts[label] += 1
            state[node] = dict(status=label, connected=available,
                               pressure_m=round(p, 5) if isfinite(p) and available else None,
                               delivered_m3_s=round(d, 12) if isfinite(d) else None,
                               requested_m3_s=round(float(requested), 12))
        frames.append(dict(time_seconds=t, counts=dict(counts), nodes=state, leak_m3_s=max(0., leak),
                           flow_m3_s=dict(zip(links, flows[i].round(12).tolist())),
                           closed=sorted(closed), valve_closed={v: k in closed for v,k in controls.items()}))
    return frames


def intervals(frames, baseline):
    periods = defaultdict(list)
    for idx, (frame, following) in enumerate(zip(frames, frames[1:])):
        for node, current in frame["nodes"].items():
            status = current["status"]
            if status not in AFFECTED | {"unknown"}:
                continue
            t = frame["time_seconds"]
            previous = baseline[idx]["nodes"][node]["status"]
            history = periods[node]
            if not history or (history[-1]["end"], history[-1]["status"], history[-1]["baseline"]) != (t, status, previous):
                history.append(dict(start=t, status=status, baseline=previous))
            history[-1]["end"] = following["time_seconds"]
    return dict(periods)


def initial_network(case):
    net = network(case["duration"])
    for pipe in case.get("standby_links", []):
        net.get_link(pipe).initial_status = "CLOSED"
    return net


def calculate(case):
    # Preserve the tank level and pump history by running from model midnight.
    # Origin is local exercise time. Replay observations stay on their original axis.
    from datetime import datetime
    if not case.get("origin"):
        return _calculate(case)
    if case.get("alert"):
        raise ValueError("Không dịch thời gian của chuỗi phát lại")
    origin = datetime.fromisoformat(case["origin"])
    offset = (origin.hour * 60 + origin.minute) * 60
    row = dict(case)
    for key in ("planned_start","planned_end","duration","start_time"):
        if row.get(key) is not None:
            row[key] += offset
    summary, phases, geometry, obs = _calculate(row, offset)
    summary.update(origin=case["origin"], warmup_s=offset, timezone="Asia/Ho_Chi_Minh")
    return summary, phases, geometry, obs


def _calculate(case, offset=0):
    started = perf_counter()
    base = initial_network(case)
    geometry = _network_elements(base)
    nodes = dict(base.junctions())
    base_results = solve(base)
    reference = frames_for(base, base_results, nodes, case, None, {})
    phases = {"baseline": reference}
    leak_node = None
    active = initial_network(case)
    if case["type"] == "leak":
        untreated, leak_node = add_leak(active, case)
        failure = solve(untreated)
        phases["failure"] = frames_for(untreated, failure, nodes, case, leak_node, {})
        active, leak_node = add_leak(active, case)
    controls = apply_controls(active, case, leak_node)
    result = solve(active)
    if leak_node:
        stop = case["planned_start"] // STEP
        if not np.allclose(readings(result)[:stop], readings(failure)[:stop], atol=1e-9, rtol=1e-7):
            raise ValueError("Pre-isolation sensor mismatch")
    current = frames_for(active, result, nodes, case, leak_node, controls)
    phases["plan"] = current
    if offset:
        for name, frames in phases.items():
            phases[name] = frames[offset // STEP:]
            for f in phases[name]:
                f["time_seconds"] -= offset
        current, reference = phases["plan"], phases["baseline"]
    for frame, normal in zip(current, reference):
        frame["changed"] = [n for n, v in frame["nodes"].items()
                            if v["status"] != normal["nodes"][n]["status"]]
    check = current[(case["planned_start"] - offset) // STEP]
    expected = set(case["isolation"]["disconnected"])
    observed = {n for n, v in check["nodes"].items()
                if not v["connected"] and reference[case["planned_start"] // STEP]["nodes"][n]["connected"]}
    warnings = [] if expected == observed else ["connectivity_mismatch"]
    comparison = {}
    for name, frames in phases.items():
        comparison[name] = dict(peak_out=max(f["counts"].get("out", 0) for f in frames),
                                peak_weak=max(f["counts"].get("weak", 0) for f in frames),
                                loss_m3=sum(f["leak_m3_s"] * STEP for f in frames[:-1]))
    summary = dict(times=[f["time_seconds"] for f in current], phases=list(phases),
                   intervals=intervals(current, reference), comparison=comparison,
                   required_m=REQUIRED_M, step_s=STEP, controls=controls, warnings=warnings,
                   segments=[case["pipe_id"], case["pipe_id"] + "_LEAK_SEGMENT"] if leak_node else [],
                   seconds=round(perf_counter() - started, 3))
    summary["trends"] = {name: [f["counts"] for f in frames] for name, frames in phases.items()}
    return summary, phases, geometry, readings(result)[offset // STEP:]
