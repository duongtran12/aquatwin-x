from pathlib import Path
from time import perf_counter
from typing import Any

from optimization.baseline import build_isolation_baseline
from optimization.candidates import generate_closure_candidates
from optimization.objective import ObjectiveWeights, score_recovery
from simulation.engine import (
    LeakScenario,
    RecoveryEvaluator,
    ValveRegistry,
)
from simulation.engine.valves import RecoveryAction


def evaluate_candidate(
    evaluator: RecoveryEvaluator,
    actions: list[RecoveryAction],
    node_count: int,
    weights: ObjectiveWeights,
) -> dict[str, Any]:
    started_at = perf_counter()
    try:
        result = evaluator.evaluate(actions, include_time_steps=False)
        objective = score_recovery(
            result["failure"]["summary"],
            result["recovery"]["summary"],
            node_count,
            len(actions),
            weights,
        )
        impact = result["impact"]
        junctions = set(evaluator.baseline_network.junction_name_list)
        supplied_junctions = junctions.intersection(result["topology"]["reachable_nodes"])
        safety_violations = []
        if not supplied_junctions:
            safety_violations.append("All consumer nodes are disconnected from sources")
        if impact["minimum_post_closure_service"] is not None and impact["minimum_post_closure_service"] <= 0:
            safety_violations.append("No demand can be served after valve closure")
        return {
            "feasible": not safety_violations,
            "actions": [action.to_dict() for action in actions],
            "applied_actions": result.get("actions", []),
            "score": objective["score"] if not safety_violations else None,
            "objective": objective,
            "topology": result["topology"],
            "impact": impact,
            "safety_violations": safety_violations,
            "summary": result["recovery"]["summary"],
            "stages": result["recovery"]["stages"],
            "computation_time_seconds": perf_counter() - started_at,
        }
    except Exception as exc:
        return {
            "feasible": False,
            "actions": [action.to_dict() for action in actions],
            "score": None,
            "error": str(exc),
            "computation_time_seconds": perf_counter() - started_at,
        }


def candidate_with_timeline(
    evaluator: RecoveryEvaluator,
    candidate: dict[str, Any] | None,
) -> dict[str, Any] | None:
    """Replay only the selected plan for the network viewer."""
    if candidate is None:
        return None
    actions = [RecoveryAction.from_dict(action) for action in candidate["actions"]]
    result = evaluator.evaluate(actions, include_time_steps=True)
    return {
        **candidate,
        "elements": result["elements"],
        "required_pressure": result["required_pressure"],
        "time_steps": result["recovery"]["time_steps"],
        "applied_actions": result["actions"],
    }


def run_exhaustive_search(
    network_path: str | Path,
    scenario: LeakScenario,
    registry: ValveRegistry,
    max_actions: int = 2,
    top_k: int = 5,
    weights: ObjectiveWeights | None = None,
) -> dict[str, Any]:
    if top_k <= 0:
        raise ValueError("top_k phải lớn hơn 0")

    search_started_at = perf_counter()
    objective_weights = weights or ObjectiveWeights()
    evaluator = RecoveryEvaluator(network_path, scenario, registry)
    candidates = generate_closure_candidates(registry, max_actions)
    evaluations = [
        evaluate_candidate(
            evaluator,
            actions,
            evaluator.source.junctions,
            objective_weights,
        )
        for actions in candidates
    ]
    feasible = [evaluation for evaluation in evaluations if evaluation["feasible"]]
    feasible.sort(
        key=lambda evaluation: (
            -float(evaluation["score"]),
            len(evaluation["actions"]),
        )
    )

    baseline_actions = build_isolation_baseline(registry, {leak.pipe_id for leak in scenario.leaks})
    baseline_ids = {action.valve_id for action in baseline_actions}
    baseline = next(
        (
            evaluation
            for evaluation in evaluations
            if {action["valve_id"] for action in evaluation["actions"]} == baseline_ids
        ),
        None,
    )
    if baseline is None:
        baseline = evaluate_candidate(evaluator, baseline_actions, evaluator.source.junctions, objective_weights)
    best_candidate = candidate_with_timeline(evaluator, feasible[0] if feasible else None)
    return {
        "algorithm": "exhaustive_search",
        "network": evaluator.source.to_dict(),
        "scenario": scenario.to_dict(),
        "weights": objective_weights.to_dict(),
        "max_actions": max_actions,
        "candidate_count": len(candidates),
        "feasible_count": len(feasible),
        "failed_count": len(evaluations) - len(feasible),
        "computation_time_seconds": perf_counter() - search_started_at,
        "failure_summary": evaluator.failure_summary,
        "isolation_baseline": baseline,
        "baseline_within_action_limit": len(baseline_actions) <= max_actions,
        "best_candidate": best_candidate,
        "ranking": feasible[:top_k],
        "failed_candidates": [
            evaluation for evaluation in evaluations if not evaluation["feasible"]
        ],
    }

