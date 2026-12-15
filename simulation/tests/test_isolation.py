from simulation.engine.isolation import SupplyGraph, find_isolation
from simulation.engine.valves import IsolationValve, ValveRegistry


def check(links, targets, states=None, missing=(), sources=("s",), directed=(), selected=None):
    graph = SupplyGraph(set(sources), links, set(directed), set())
    valves = [IsolationValve(k + side, k, side) for k in links for side in ("start", "end")
              if k + side not in missing]
    return find_isolation(graph, ValveRegistry("fixture", valves), targets, states, selected)


def test_single_feed_and_closed():
    links = {"p": ("s", "b"), "q": ("b", "c")}
    single = check(links, ["p"])
    assert single["disconnected"] == ["b", "c"]
    assert [a["valve_id"] for a in single["actions"]] == ["pstart"]
    assert not check(links, ["p"], {"pstart": "closed"})["actions"]
    assert not check(links, ["p"], {"pstart": "unknown"})["feasible"]


def test_two_sources_loop_and_reopened_path():
    links = {"p": ("s", "b"), "q": ("b", "t")}
    sources = ("s","t")
    assert len(check(links, ["p"], sources=sources)["actions"]) == 2
    failed = check(links, ["p"], sources=sources, selected=["pstart"])
    assert failed["remaining_path"] == ["t","q","b","p"]
    one_way = check(links, ["p"], sources=sources, directed=["q"])
    assert len(one_way["actions"]) == 1
    loop = {**links, "r": ("s", "t")}
    assert len(check(loop, ["p"])["actions"]) == 2


def test_missing_or_stuck_and_no_solution():
    links = {"supply": ("s", "a"), "p": ("a", "b")}
    for state, missing in [({"pstart": "stuck_open"}, []), ({}, ["pstart"])]:
        extended = check(links, ["p"], state, missing)
        assert extended["actions"][0]["reason"] == "extended"
        assert extended["disconnected"] == ["a","b"]
    failed = check(links, ["p"], missing=["pstart","supplystart","supplyend"])
    assert not failed["feasible"] and failed["remaining_path"][0] == "s"


def test_branch_and_multiple_repair_segments():
    links = {"left": ("s","mid"), "right": ("mid","t"), "branch": ("u","mid"), "house": ("mid","h")}
    result = check(links, ["left","right","left"], sources=["s","t","u"])
    assert {v["valve_id"] for v in result["actions"]} == {"leftstart","rightend","branchend"}
    assert result["disconnected"] == ["h","mid"]
