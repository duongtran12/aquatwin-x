from simulation.engine.valves import RecoveryAction, ValveRegistry
from collections.abc import Iterable


def build_isolation_baseline(
    registry: ValveRegistry,
    failed_pipe_id: str | Iterable[str],
) -> list[RecoveryAction]:
    pipe_ids = [failed_pipe_id] if isinstance(failed_pipe_id, str) else sorted(set(failed_pipe_id))
    if not pipe_ids:
        raise ValueError("Cần ít nhất một ống sự cố để tạo baseline cô lập")
    actions = []
    seen_valves = set()
    for pipe_id in pipe_ids:
        valves = sorted((valve for valve in registry.valves if valve.link_id == pipe_id), key=lambda valve: (valve.endpoint, valve.valve_id))
        if {valve.endpoint for valve in valves} != {"start", "end"}:
            raise ValueError(f"Pipe '{pipe_id}' cần van ở cả đầu và cuối để tạo baseline cô lập")
        for valve in valves:
            if valve.valve_id not in seen_valves:
                actions.append(RecoveryAction(valve.valve_id, "CLOSED"))
                seen_valves.add(valve.valve_id)
    return actions

