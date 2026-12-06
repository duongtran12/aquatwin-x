from pathlib import Path

import pytest

from optimization.baseline import build_isolation_baseline
from optimization.ga_runner import run_genetic_search
from optimization.genetic import GeneticConfig
from optimization.runner import run_exhaustive_search
from simulation.engine import LeakScenario, RecoveryAction, load_valve_registry
from simulation.engine.simulator import run_failure, run_manual_recovery


ROOT = Path(__file__).resolve().parents[2]
NETWORK = ROOT / "simulation/networks/aquatwin_demo.inp"
VALVES = ROOT / "simulation/valves/aquatwin_demo_valves.json"


def scenario():
    return LeakScenario.from_dict({
        "leaks": [
            {"leak_id": "L1", "pipe_id": "P3", "position_percent": 25, "area": 0.0002, "start_time": 3600, "repair_time": 10800},
            {"leak_id": "L2", "pipe_id": "P3", "position_percent": 75, "area": 0.0003, "start_time": 3600, "repair_time": 14400},
            {"leak_id": "L3", "pipe_id": "P4", "position_percent": 50, "area": 0.0002, "start_time": 7200, "repair_time": 18000},
        ],
        "duration_seconds": 21600, "time_step_seconds": 3600,
        "detection_time": 3600, "closure_time": 7200,
    })


def test_recovery_maps_end_valves_to_last_segments_and_restores_per_pipe() -> None:
    incident = scenario()
    registry = load_valve_registry(VALVES)
    actions = build_isolation_baseline(registry, ["P3", "P3", "P4"])
    failure = run_failure(NETWORK, incident)
    recovery = run_manual_recovery(NETWORK, incident, registry, actions)
    applied = {item["valve_id"]: item for item in recovery["actions"]}
    links = {link["id"]: link for link in recovery["elements"]["links"]}
    failure_steps = {step["time_seconds"]: step for step in failure["time_steps"]}
    recovery_steps = {step["time_seconds"]: step for step in recovery["recovery"]["time_steps"]}

    assert len(actions) == 4
    assert len({action.valve_id for action in actions}) == 4
    assert applied["V_P3_START"]["link_id"] == "P3"
    assert links[applied["V_P3_END"]["link_id"]]["source"] == recovery["leak_node_ids"]["L2"]
    assert links[applied["V_P3_END"]["link_id"]]["target"] == "J3"
    assert links[applied["V_P4_END"]["link_id"]]["source"] == recovery["leak_node_ids"]["L3"]
    assert links[applied["V_P4_END"]["link_id"]]["target"] == "J4"
    assert applied["V_P3_END"]["restore_time_seconds"] == 14400
    assert applied["V_P4_END"]["restore_time_seconds"] == 18000
    assert recovery_steps[3600]["metrics"]["leak_flowrate"] == pytest.approx(failure_steps[3600]["metrics"]["leak_flowrate"])
    assert recovery_steps[10800]["metrics"]["leak_flowrate"] < failure_steps[10800]["metrics"]["leak_flowrate"]
    assert set(recovery["recovery"]["summary"]["leaks"][index]["leak_id"] for index in range(3)) == {"L1", "L2", "L3"}
    assert recovery["recovery"]["summary"]["total_leakage_volume"] == pytest.approx(
        sum(item["total_leakage_volume"] for item in recovery["recovery"]["summary"]["leaks"])
    )


def test_ga_scores_whole_multi_pipe_scenario_and_keeps_full_baseline() -> None:
    result = run_genetic_search(
        NETWORK, scenario(), load_valve_registry(VALVES),
        config=GeneticConfig(population_size=6, generations=2, max_actions=2, seed=7),
        top_k=3,
    )

    assert result["baseline_within_action_limit"] is False
    assert len(result["isolation_baseline"]["actions"]) == 4
    assert len(result["failure_summary"]["leaks"]) == 3
    assert result["best_candidate"] is not None
    assert len(result["best_candidate"]["applied_actions"]) == len(result["best_candidate"]["actions"])
    assert all(len(plan["actions"]) <= 2 for plan in result["ranking"])
    assert len(result["best_candidate"]["time_steps"][0]["leaks"]) == 3
    assert result["best_candidate"]["summary"]["total_leakage_volume"] == pytest.approx(
        sum(item["total_leakage_volume"] for item in result["best_candidate"]["summary"]["leaks"])
    )


def test_exhaustive_search_keeps_multi_pipe_baseline_outside_action_limit() -> None:
    result = run_exhaustive_search(
        NETWORK, scenario(), load_valve_registry(VALVES), max_actions=1, top_k=2,
    )
    assert result["baseline_within_action_limit"] is False
    assert len(result["isolation_baseline"]["actions"]) == 4
    assert result["candidate_count"] == 13
    assert all(len(plan["actions"]) <= 1 for plan in result["ranking"])


def test_duplicate_manual_valve_action_is_rejected() -> None:
    action = RecoveryAction("V_P3_START", "CLOSED")
    with pytest.raises(ValueError, match="chỉ được xuất hiện một lần"):
        run_manual_recovery(NETWORK, scenario(), load_valve_registry(VALVES), [action, action])
