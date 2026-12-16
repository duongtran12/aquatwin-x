"""Enumerate small sets of bypasses. Search larger sets within a fixed WNTR budget."""
from itertools import product
from random import Random

from simulation.engine.isolation import SupplyGraph, find_isolation
from .config import STEP
from .hydraulics import network


def isolate_case(case, registry, opened=(), manual=None):
    standby = set(case.get("standby", []))
    opened = set(opened)
    if not opened <= standby:
        raise ValueError("Chỉ mở van dự phòng đã khai báo")
    graph = SupplyGraph.from_network(network(case["duration"]))
    links = {v: registry.get(v).link_id for v in standby}
    if set(links.values()) & graph.closed:
        raise ValueError("Liên thông bị khóa trong mô hình gốc")
    states = {v: "stuck_open" for v in case["unavailable"]}
    # An actuated bypass cannot also be used as a shut-off within the same plan.
    for valve in registry.valves:
        if valve.link_id in links.values():
            states[valve.valve_id] = "stuck_open"
    graph.closed.update(links[v] for v in standby - opened)
    iso = find_isolation(graph, registry, [case["pipe_id"]], states, manual)
    iso["unavailable"] = case["unavailable"]
    for v in sorted(opened):
        iso["actions"].append(dict(**registry.get(v).to_dict(), before="CLOSED", status="OPEN", reason="bypass"))
    for action in iso["actions"]:
        action.update(close_at=case["planned_start"], reopen_at=case["planned_end"])
    case.update(isolation=iso, standby_links=sorted(links.values()), open_links=sorted(links[v] for v in opened))
    return iso


def rank(summary, case):
    periods = summary["intervals"]
    minutes = {s: sum((p["end"] - p["start"]) // 60 for rows in periods.values()
                      for p in rows if p["status"] == s) for s in ("out", "weak", "short")}
    priority = {n: periods.get(n, []) for n in case.get("priority", [])}
    reason = None
    if summary["warnings"] or any(s.get("unknown") for s in summary["trends"]["plan"]):
        reason = "uncertain"
    elif any(priority.values()):
        reason = "priority"
    score = [minutes["out"], minutes["weak"] + minutes["short"],
             round(summary["comparison"]["plan"]["loss_m3"], 6), len(summary["actions"])]
    return dict(plan_id=summary["run_id"], planned_start=case["planned_start"], planned_end=case["planned_end"],
                isolation=case["isolation"], open_links=case.get("open_links", []), score=score,
                reason=reason, affected=list(periods), priority=priority,
                outage_by_node={node:sum((p["end"]-p["start"])//60 for p in rows
                    if p["status"]=="out") for node,rows in periods.items()})


def search(case, alternate, evaluate, seed=42, budget=8):
    starts = [case["planned_start"]]
    if alternate is not None and alternate != starts[0]:
        end = alternate + case["planned_end"] - starts[0]
        if case["type"] != "maintenance" or alternate % STEP or alternate <= 0 or end >= case["duration"]:
            raise ValueError("Lịch thay thế phải nằm trong cùng kỳ mô phỏng và khớp bước 5 phút")
        starts.append(alternate)
    genes = case.get("standby", [])
    domain = list(product(starts, product((False, True), repeat=len(genes))))
    scores = {}

    def test(chromosome):
        start, mask = chromosome
        selected = [v for v, bit in zip(genes, mask) if bit]
        scores[chromosome] = evaluate(start, selected) or [float("inf")]

    if len(domain) <= budget:
        for item in domain:
            test(item)
        method = "exhaustive"
    else:
        method = "GA"
        rng = Random(seed)
        test(domain[0])
        for item in rng.sample(domain[1:], 3):
            test(item)
        while len(scores) < budget:
            parents = sorted(scores, key=scores.get)[:3]
            a, b = rng.sample(parents, 2)
            cut = rng.randrange(len(genes))
            bits = list(a[1][:cut] + b[1][cut:])
            mutation = rng.randrange(len(bits))
            bits[mutation] = not bits[mutation]
            child = (rng.choice([a[0], b[0]]), tuple(bits))
            if child in scores:
                child = rng.choice([c for c in domain if c not in scores])
            test(child)
    return dict(method=method, seed=seed, budget=budget, evaluated=len(scores), space=len(domain))
