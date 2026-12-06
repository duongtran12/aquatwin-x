from pathlib import Path

import pytest

from simulation.engine import LeakScenario
from simulation.engine.simulator import read_wntr_elements, run_failure


NETWORK = Path(__file__).resolve().parents[1] / "networks/aquatwin_demo.inp"


def scenario_for(points):
    return LeakScenario.from_dict({
        "leaks": points,
        "duration_seconds": 21600, "time_step_seconds": 3600,
        "detection_time": 7200, "closure_time": 10800,
    })


def point(leak_id, pipe_id, position, start=3600, repair=18000):
    return {
        "leak_id": leak_id, "pipe_id": pipe_id,
        "position_percent": position, "area": 0.0002,
        "start_time": start, "repair_time": repair,
    }


def check_volume_balance(result):
    for step in result["time_steps"]:
        assert step["metrics"]["leak_flowrate"] == pytest.approx(sum(leak["flowrate"] for leak in step["leaks"]))
        assert step["metrics"]["leakage_volume_interval"] == pytest.approx(sum(leak["leakage_volume_interval"] for leak in step["leaks"]))
    assert result["summary"]["total_leakage_volume"] == pytest.approx(sum(leak["total_leakage_volume"] for leak in result["summary"]["leaks"]))
    assert result["time_steps"][-1]["metrics"]["cumulative_leakage_volume"] == pytest.approx(result["summary"]["total_leakage_volume"])


def test_two_leaks_on_one_pipe_split_at_original_positions() -> None:
    scenario = scenario_for([point("L1", "P3", 25), point("L2", "P3", 75)])
    result = run_failure(NETWORK, scenario)
    original = next(link for link in read_wntr_elements(NETWORK)["links"] if link["id"] == "P3")
    segments = [link for link in result["elements"]["links"] if link["id"] == "P3" or link["id"].startswith("AQX_SEG_")]

    assert set(result["leak_node_ids"]) == {"L1", "L2"}
    assert len(set(result["leak_node_ids"].values())) == 2
    assert len(segments) == 3
    assert sum(link["length"] for link in segments) == pytest.approx(original["length"])
    assert sorted(link["length"] / original["length"] for link in segments) == pytest.approx([0.25, 0.25, 0.5])
    first_node = result["leak_node_ids"]["L1"]
    second_node = result["leak_node_ids"]["L2"]
    assert any(link["source"] == original["source"] and link["target"] == first_node for link in segments)
    assert any(link["source"] == first_node and link["target"] == second_node for link in segments)
    assert any(link["source"] == second_node and link["target"] == original["target"] for link in segments)
    check_volume_balance(result)


def test_leak_node_ids_do_not_depend_on_input_order() -> None:
    points = [point("L1", "P3", 25), point("L2", "P3", 75)]
    forward = run_failure(NETWORK, scenario_for(points))
    backward = run_failure(NETWORK, scenario_for(list(reversed(points))))

    assert forward["leak_node_ids"] == backward["leak_node_ids"]


def test_leaks_on_different_pipes_follow_independent_times() -> None:
    scenario = scenario_for([
        point("L1", "P3", 30, start=3600, repair=10800),
        point("L2", "P4", 70, start=7200, repair=18000),
    ])
    result = run_failure(NETWORK, scenario)
    steps = {step["time_seconds"]: {leak["leak_id"]: leak for leak in step["leaks"]} for step in result["time_steps"]}

    assert steps[3600]["L1"]["flowrate"] > 0
    assert steps[3600]["L2"]["flowrate"] == pytest.approx(0)
    assert steps[10800]["L1"]["flowrate"] == pytest.approx(0)
    assert steps[10800]["L2"]["flowrate"] > 0
    assert steps[18000]["L2"]["flowrate"] == pytest.approx(0)
    check_volume_balance(result)


def test_endpoint_leak_uses_existing_junction() -> None:
    scenario = scenario_for([point("L1", "P3", 0)])
    result = run_failure(NETWORK, scenario)

    assert result["leak_node_ids"]["L1"] in {node["id"] for node in read_wntr_elements(NETWORK)["nodes"]}
    check_volume_balance(result)


def test_reservoir_endpoint_reports_unsupported_location() -> None:
    with pytest.raises(ValueError, match="không hỗ trợ rò trực tiếp"):
        run_failure(NETWORK, scenario_for([point("L1", "P1", 0)]))
