from pathlib import Path

from optimization.ga_runner import run_genetic_search
from optimization.genetic import GeneticConfig
from simulation.engine import LeakScenario, load_valve_registry


ROOT = Path(__file__).resolve().parents[2]


def test_real_ga_explains_ranked_plans_and_keeps_full_baseline() -> None:
    scenario = LeakScenario(
        pipe_id="P3", leak_area=0.0005, start_time=3600, end_time=18000,
        duration_seconds=21600, time_step_seconds=3600,
        detection_time=3600, closure_time=7200, repair_time=18000,
    )
    result = run_genetic_search(
        ROOT / "simulation/networks/aquatwin_demo.inp", scenario,
        load_valve_registry(ROOT / "simulation/valves/aquatwin_demo_valves.json"),
        config=GeneticConfig(population_size=6, generations=2, max_actions=1, seed=7),
        top_k=3,
    )

    assert result["baseline_within_action_limit"] is False
    assert len(result["isolation_baseline"]["actions"]) == 2
    assert all(len(plan["actions"]) <= 1 for plan in result["ranking"])
    assert result["best_candidate"]["impact"]["minimum_pressure_m"] is not None
    assert isinstance(result["ranking"][0]["impact"]["affected_node_ids"], list)
    assert result["evaluation_budget"] == 120
