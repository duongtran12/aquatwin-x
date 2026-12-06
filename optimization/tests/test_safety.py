from types import SimpleNamespace

from optimization.objective import ObjectiveWeights
from optimization.runner import evaluate_candidate


SUMMARY = {
    "minimum_service_availability": 0.8,
    "maximum_pressure_violations": 0,
    "maximum_affected_nodes": 0,
    "total_leakage_volume": 10.0,
}


def test_rejects_plan_that_disconnects_every_consumer() -> None:
    evaluator = SimpleNamespace(
        baseline_network=SimpleNamespace(junction_name_list=["J1"]),
        source=SimpleNamespace(junctions=1),
        evaluate=lambda *_args, **_kwargs: {
            "failure": {"summary": {**SUMMARY, "total_leakage_volume": 20.0}},
            "recovery": {"summary": SUMMARY, "stages": {}},
            "topology": {"reachable_nodes": ["R1"], "isolated_nodes": ["J1"]},
            "impact": {"minimum_post_closure_service": 0.0, "affected_node_ids": ["J1"], "minimum_pressure_m": 0},
        },
    )

    result = evaluate_candidate(evaluator, [], 1, ObjectiveWeights())

    assert result["feasible"] is False
    assert result["score"] is None
    assert len(result["safety_violations"]) == 2
