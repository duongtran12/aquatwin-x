"""Endpoint-aware isolation. Every pipe has an interior vertex distinct from its ends."""
from collections import Counter, defaultdict, deque
from dataclasses import dataclass

from .valves import ValveRegistry


@dataclass(frozen=True)
class SupplyGraph:
    sources: set[str]
    links: dict[str, tuple[str, str]]
    directed: set[str]
    closed: set[str]

    @classmethod
    def from_network(cls, net):
        links = {key: (obj.start_node_name, obj.end_node_name) for key, obj in net.links()}
        directed = set(net.pump_name_list) | {k for k, p in net.pipes() if p.check_valve}
        directed.update(k for k, v in net.valves() if v.valve_type in ("PRV", "PSV", "FCV"))
        closed = {k for k, obj in net.links() if int(obj.initial_status) == 0}
        return cls(set(net.reservoir_name_list + net.tank_name_list), links, directed, closed)

    def edges(self, registry, states):
        by_end = {(v.link_id, v.endpoint): v.valve_id for v in registry.valves}
        for link, (a, b) in self.links.items():
            if link in self.closed:
                continue
            middle = ("pipe", link)
            for start, end, side in ((a, middle, "start"), (middle, b, "end")):
                valve = by_end.get((link, side))
                if states.get(valve) in ("closed", "stuck_closed"):
                    continue
                yield start, end, valve
                if link not in self.directed:
                    yield end, start, valve


def flood(edges, sources, blocked):
    """Store predecessors so a failed check can show the remaining supply path."""
    parents = dict.fromkeys(sorted(sources))
    queue = deque(parents)
    while queue:
        here = queue.popleft()
        for other, valve in edges[here]:
            if valve not in blocked and other not in parents:
                parents[other] = here
                queue.append(other)
    return parents


def find_isolation(graph: SupplyGraph, registry: ValveRegistry, pipes, states=None, selected=None):
    states = states or {}
    targets = {("pipe", pipe) for pipe in pipes}
    if not targets or not set(pipes) <= graph.links.keys():
        raise ValueError("Unknown repair segment")
    endpoints = Counter(node for pipe in set(pipes) for node in graph.links[pipe])
    interior = {node for node, count in endpoints.items() if count > 1}
    forward, reverse = defaultdict(list), defaultdict(list)
    for start, end, valve in graph.edges(registry, states):
        forward[start].append((end, valve))
        reverse[end].append((start, valve))
    before = flood(forward, graph.sources, set())
    candidates, uncertain = set(), set()
    visited = targets | interior
    queue = deque([*sorted(targets), *sorted(interior)])
    while queue:
        current = queue.popleft()
        for other, valve in reverse[current]:
            if other in visited:
                continue
            condition = states.get(valve, "open")
            if valve and condition == "open":
                candidates.add(valve)
                continue
            if condition == "unknown":
                uncertain.add(valve)
            queue.append(other)
            visited.add(other)

    if selected is None:
        # A downstream branch without its own source needs no extra closure.
        for valve in sorted(candidates):
            if (targets | interior).isdisjoint(flood(forward, graph.sources, candidates - {valve})):
                candidates.remove(valve)
    else:
        candidates = set(selected)
        for valve in candidates:
            registry.get(valve)
            if states.get(valve, "open") != "open":
                raise ValueError("Valve unavailable")
    after = flood(forward, graph.sources, candidates)
    route = []
    reachable = (targets | interior).intersection(after)
    if reachable:
        step = sorted(reachable, key=str)[0]
        while step is not None:
            route.append(step if isinstance(step, str) else step[1])
            step = after[step]
    actions = []
    for valve_id in sorted(candidates):
        valve = registry.get(valve_id)
        actions.append({**valve.to_dict(), "before": "OPEN", "status": "CLOSED",
                        "reason": "endpoint" if valve.link_id in pipes else "extended"})
    return {
        "feasible": not route and not uncertain,
        "actions": actions, "remaining_path": route[::-1], "unknown": sorted(uncertain),
        "disconnected": sorted(k for k in before.keys() - after.keys() if isinstance(k, str)),
        "unavailable": sorted(k for k, v in states.items() if v == "stuck_open"),
        "already_closed": sorted(k for k,v in states.items() if v in ("closed", "stuck_closed")),
    }
