"""Reproducible WNTR integration check for M5.5.

Run: python -m experiments.verify_multi_leak
"""

import json
import math
from pathlib import Path
from time import perf_counter

from optimization.baseline import build_isolation_baseline
from optimization.ga_runner import run_genetic_search
from optimization.genetic import GeneticConfig
from simulation.engine import LeakScenario, load_valve_registry
from simulation.engine.simulator import get_wntr_status, run_failure, run_manual_recovery


ROOT = Path(__file__).resolve().parents[1]
NETWORK = ROOT / "simulation/networks/aquatwin_demo.inp"
VALVES = ROOT / "simulation/valves/aquatwin_demo_valves.json"


def _point(leak_id: str, pipe: str, position: int, start: int, repair: int) -> dict:
    return {
        "leak_id": leak_id, "pipe_id": pipe, "position_percent": position,
        "area": 0.0002, "start_time": start, "repair_time": repair,
    }


CASES = {
    "single_legacy": {
        "pipe_id": "P3", "leak_area": 0.0002, "start_time": 3600,
        "end_time": 14400, "duration_seconds": 21600,
        "time_step_seconds": 3600, "detection_time": 3600, "closure_time": 7200,
    },
    "same_pipe": {
        "leaks": [_point("L1", "P3", 25, 3600, 14400), _point("L2", "P3", 75, 3600, 18000)],
        "duration_seconds": 21600, "time_step_seconds": 3600,
        "detection_time": 3600, "closure_time": 7200,
    },
    "different_pipes": {
        "leaks": [_point("L1", "P3", 30, 3600, 18000), _point("L2", "P4", 70, 3600, 18000)],
        "duration_seconds": 21600, "time_step_seconds": 3600,
        "detection_time": 3600, "closure_time": 7200,
    },
    "staggered": {
        "leaks": [_point("L1", "P3", 25, 3600, 10800), _point("L2", "P3", 75, 7200, 14400), _point("L3", "P4", 50, 10800, 18000)],
        "duration_seconds": 21600, "time_step_seconds": 3600,
        "detection_time": 3600, "closure_time": 7200,
    },
}


def _check_timeline(steps: list[dict], scenario: LeakScenario) -> None:
    assert [step["time_seconds"] for step in steps] == list(range(0, scenario.duration + 1, scenario.step))
    total = 0.0
    for index, step in enumerate(steps):
        t = step["time_seconds"]
        leaks = {leak["leak_id"]: leak for leak in step["leaks"]}
        assert set(leaks) == {point.leak_id for point in scenario.leaks}
        assert math.isclose(step["metrics"]["leak_flowrate"], sum(leak["flowrate"] for leak in leaks.values()), abs_tol=1e-9)
        assert math.isclose(step["metrics"]["leakage_volume_interval"], sum(leak["leakage_volume_interval"] for leak in leaks.values()), abs_tol=1e-7)
        for point in scenario.leaks:
            if t < point.start_time or t >= point.repair_time:
                assert abs(leaks[point.leak_id]["flowrate"]) < 1e-9
        if index + 1 < len(steps):
            total += step["metrics"]["leak_flowrate"] * scenario.step
    assert math.isclose(steps[-1]["metrics"]["cumulative_leakage_volume"], total, abs_tol=1e-6)


def verify() -> dict:
    runtime = get_wntr_status()
    if not runtime["available"]:
        raise RuntimeError(runtime["error"])
    registry = load_valve_registry(VALVES)
    reports = []
    for name, payload in CASES.items():
        scenario = LeakScenario.from_dict(payload)
        start = perf_counter()
        failure = run_failure(NETWORK, scenario)
        failure_seconds = perf_counter() - start
        _check_timeline(failure["time_steps"], scenario)
        assert math.isclose(failure["summary"]["total_leakage_volume"], sum(item["total_leakage_volume"] for item in failure["summary"]["leaks"]), abs_tol=1e-6)

        actions = build_isolation_baseline(registry, {leak.pipe_id for leak in scenario.leaks})
        assert len(actions) == len({action.valve_id for action in actions})
        start = perf_counter()
        manual = run_manual_recovery(NETWORK, scenario, registry, actions)
        manual_seconds = perf_counter() - start
        _check_timeline(manual["recovery"]["time_steps"], scenario)
        assert len(manual["actions"]) == len(actions)
        assert math.isclose(manual["recovery"]["summary"]["total_leakage_volume"], sum(item["total_leakage_volume"] for item in manual["recovery"]["summary"]["leaks"]), abs_tol=1e-6)
        assert manual["recovery"]["summary"]["total_leakage_volume"] < failure["summary"]["total_leakage_volume"]
        for failed, recovered in zip(failure["time_steps"], manual["recovery"]["time_steps"]):
            if failed["time_seconds"] < scenario.closure:
                assert math.isclose(failed["metrics"]["leak_flowrate"], recovered["metrics"]["leak_flowrate"], abs_tol=1e-9)

        start = perf_counter()
        ga = run_genetic_search(
            NETWORK, scenario, registry,
            config=GeneticConfig(population_size=4, generations=1, max_actions=2, seed=7), top_k=3,
        )
        ga_seconds = perf_counter() - start
        best = ga["best_candidate"]
        assert best is not None and math.isfinite(best["score"])
        assert len(best["actions"]) <= 2
        assert len(ga["isolation_baseline"]["actions"]) == len(actions)
        assert all("error" not in candidate for candidate in ga["failed_candidates"])
        _check_timeline(best["time_steps"], scenario)
        reports.append({
            "case": name, "leaks": len(scenario.leaks), "baseline_valves": len(actions),
            "failure_m3": round(failure["summary"]["total_leakage_volume"], 4),
            "recovery_m3": round(manual["recovery"]["summary"]["total_leakage_volume"], 4),
            "ga_score": round(best["score"], 4), "ga_candidates": ga["unique_evaluated_count"],
            "ga_infeasible": ga["failed_count"],
            "failure_seconds": round(failure_seconds, 3),
            "manual_seconds": round(manual_seconds, 3),
            "ga_seconds": round(ga_seconds, 3),
            "status": "passed",
        })
    return {"wntr_version": runtime["version"], "network": NETWORK.name, "cases": reports}


if __name__ == "__main__":
    print(json.dumps(verify(), ensure_ascii=False, indent=2))
