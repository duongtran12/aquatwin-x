from pathlib import Path

import pytest

from optimization.runner import candidate_with_timeline
from optimization.ga_runner import run_genetic_search
from optimization.genetic import GeneticConfig
from simulation.engine import LeakScenario, RecoveryAction, load_valve_registry
from simulation.engine.simulator import RecoveryEvaluator, run_failure, run_manual_recovery


ROOT = Path(__file__).resolve().parents[2]
NETWORK = ROOT / "simulation" / "networks" / "aquatwin_demo.inp"
VALVES = ROOT / "simulation" / "valves" / "aquatwin_demo_valves.json"


def test_wntr_recovery_waits_for_closure_and_restores_after_repair() -> None:
    scenario = LeakScenario(
        "P3", 0.0005, 3600, 18000,
        duration_seconds=28800,
        time_step_seconds=1800,
        detection_time=7200,
        closure_time=10800,
        repair_time=18000,
    )
    actions = [RecoveryAction("V_P3_START", "CLOSED"), RecoveryAction("V_P3_END", "CLOSED")]
    failure = run_failure(NETWORK, scenario)
    recovery = run_manual_recovery(NETWORK, scenario, load_valve_registry(VALVES), actions)
    failure_by_time = {step["time_seconds"]: step for step in failure["time_steps"]}
    recovery_by_time = {step["time_seconds"]: step for step in recovery["recovery"]["time_steps"]}

    assert list(recovery_by_time) == list(range(0, 28801, 1800))
    for time in (0, 3600, 9000):
        assert recovery_by_time[time]["metrics"]["leak_flowrate"] == pytest.approx(
            failure_by_time[time]["metrics"]["leak_flowrate"]
        )
    assert recovery_by_time[12600]["metrics"]["leak_flowrate"] < failure_by_time[12600]["metrics"]["leak_flowrate"]
    assert any(node["id"] == "P3_LEAK_NODE" for node in failure_by_time[12600]["nodes"])
    assert all("status" in link and "velocity" in link for link in recovery_by_time[12600]["links"])
    assert any(link["status"] == 0 for link in recovery_by_time[12600]["links"])
    assert recovery_by_time[18000]["metrics"]["leak_flowrate"] == pytest.approx(0)
    assert recovery_by_time[19800]["metrics"]["service_availability"] == pytest.approx(
        failure_by_time[19800]["metrics"]["service_availability"]
    )
    assert recovery["recovery"]["summary"]["total_leakage_volume"] == pytest.approx(
        sum(stage["total_leakage_volume"] for stage in recovery["recovery"]["stages"].values())
    )
    assert recovery["recovery"]["stages"]["isolated"]["start_time_seconds"] == 10800


def test_invalid_event_order_and_grid_are_rejected() -> None:
    with pytest.raises(ValueError):
        LeakScenario("P3", 0.0005, 3600, 18000, detection_time=7200, closure_time=18000)
    with pytest.raises(ValueError):
        LeakScenario("P3", 0.0005, 3600, 18000, time_step_seconds=1800, detection_time=7500)


def test_selected_optimization_plan_has_replayable_hydraulic_timeline() -> None:
    scenario = LeakScenario(
        "P3", 0.0005, 3600, 18000,
        duration_seconds=28800, time_step_seconds=1800,
        detection_time=7200, closure_time=10800, repair_time=18000,
    )
    evaluator = RecoveryEvaluator(NETWORK, scenario, load_valve_registry(VALVES))
    candidate = {"actions": [{"valve_id": "V_P3_START", "status": "CLOSED"}, {"valve_id": "V_P3_END", "status": "CLOSED"}], "score": 70}
    selected = candidate_with_timeline(evaluator, candidate)

    assert selected is not None
    assert selected["score"] == 70
    assert candidate.get("time_steps") is None
    assert selected["elements"]["links"]
    assert selected["required_pressure"] > 0
    steps = {step["time_seconds"]: step for step in selected["time_steps"]}
    failure = {step["time_seconds"]: step for step in evaluator.failure_steps}
    assert len(steps) == 17
    assert steps[9000]["metrics"]["leak_flowrate"] == pytest.approx(failure[9000]["metrics"]["leak_flowrate"])
    assert steps[12600]["metrics"]["leak_flowrate"] < failure[12600]["metrics"]["leak_flowrate"]
    assert any(link["status"] == 0 for link in steps[12600]["links"])


def test_ga_result_exposes_selected_plan_timeline() -> None:
    scenario = LeakScenario(
        "P3", 0.0005, 3600, 18000,
        duration_seconds=28800, time_step_seconds=1800,
        detection_time=7200, closure_time=10800, repair_time=18000,
    )
    result = run_genetic_search(
        NETWORK, scenario, load_valve_registry(VALVES),
        GeneticConfig(population_size=4, generations=1, max_actions=1),
    )
    best = result["best_candidate"]
    assert best is not None
    assert len(best["time_steps"]) == 17
    assert best["elements"]["links"]
    assert "time_steps" not in result["ranking"][0]
