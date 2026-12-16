"""Offline research only. Freeze candidate zones and test plan before measuring."""

import argparse
import gc
from pathlib import Path
from time import perf_counter

import numpy as np

from simulation.engine.simulator import HydraulicConvergenceError
from simulation.ltown.config import PRESSURE, STEP, digest, load, write
from simulation.ltown.detector import WINDOW, alert_starts, features, load_model, score
from simulation.ltown.hydraulics import add_leak, network, readings, solve
from simulation.ltown.validate_dataset import FOLDER, read_pair

PLAN = Path("protocol.json")
MANIFEST = load(FOLDER / "manifest.json")
MODEL = load_model()
SEED = 191219


def freeze():
    if PLAN.exists():
        raise FileExistsError("Protocol already frozen")
    net = network(3600)

    def midpoint(link):
        return (link.start_node.coordinates[0] + link.end_node.coordinates[0]) / 2

    lengths = {k: p.length for k, p in net.pipes()}
    total = sum(lengths.values())
    used = 0
    zones = {}
    for k, p in sorted(net.pipes(), key=lambda row: midpoint(row[1])):
        z = str(int((used + p.length / 2) * 10 / total))
        zones[k] = z
        used += p.length
    ratio = {
        z: sum(lengths[k] for k in zones if zones[k] == z) / total
        for z in sorted(set(zones.values()))
    }
    assert max(ratio.values()) < 0.15
    blocked = {g["pipe_id"] for g in MANIFEST["groups"]}
    rng = np.random.default_rng(SEED)
    tests = []
    for z in ratio:
        pipes = [k for k, v in zones.items() if v == z and k not in blocked]
        for k in rng.choice(pipes, 5, replace=False):
            tests.append(
                {
                    "pipe_id": str(k),
                    "shift": 60000 + len(tests) * STEP,
                    "multiplier": float(rng.uniform(0.9, 1.2)),
                    "duration": 3600,
                    "planned_end": 3600,
                    "start_time": int(rng.integers(6, 9)) * STEP,
                    "position_percent": int(rng.integers(22, 78)),
                    "area": float(rng.choice([0.00012, 0.00022, 0.00035, 0.0005])),
                }
            )
    mapping = {}
    for n in PRESSURE:
        x = net.get_node(n).coordinates[0]
        mapping[n] = zones[min(zones, key=lambda k: abs(midpoint(net.get_link(k)) - x))]
    plan = {
        "seed": SEED,
        "version": MODEL["model_version"],
        "zones": zones,
        "sensor": mapping,
        "shares": ratio,
        "tests": tests,
        "network_m": total,
        "min_hits": 40,
        "min_lead": 5,
        "limit": 0.30,
        "max_zones": 2,
        "metric": "first alert only, missed and solver failures count as misses",
    }
    write(PLAN, plan)
    Path("lock.txt").write_text(digest(plan))
    print(digest(plan), ratio)


def signature(window):
    delta = window[0] - window[-1]
    p = delta[:-3] - np.median(delta[:-3])
    vector = np.r_[p, delta[-3:] * 100]
    return vector / max(1e-12, np.linalg.norm(vector))


def first(data):
    series = []
    for i in range(len(data)):
        x = features(data[max(0, i - WINDOW + 1) : i + 1])
        series.append(float(score(MODEL, x)) if x is not None else None)
    return next(alert_starts(series, MODEL["threshold"], MODEL["consecutive"]), None)


def rank(data, library, mapping):
    tick = first(data)
    if tick is None:
        return None, [], []
    w = data[tick - WINDOW + 1 : tick + 1]
    q = signature(w)
    sims = sorted(((float(v @ q), zone) for v, zone in library), reverse=True)
    near = [mapping[PRESSURE[i]] for i in np.argsort(w[-1, :-3] - w[0, :-3])]
    return (
        tick * STEP,
        list(dict.fromkeys(z for _, z in sims))[:2],
        list(dict.fromkeys(near))[:2],
    )


def simulate(case):
    net = network(case["duration"], case["multiplier"], case["shift"])
    leaking, _ = add_leak(net, case)
    obs = readings(solve(leaking))[:-1]
    rng = np.random.default_rng(SEED + case["shift"])
    obs[:, :-3] += rng.normal(0, 0.02, obs[:, :-3].shape)
    obs[:, -3:] += rng.normal(0, 0.00002, obs[:, -3:].shape)
    return obs


def run():
    plan = load(PLAN)
    assert (
        digest(plan) == Path("lock.txt").read_text()
        and plan["version"] == MODEL["model_version"]
    )
    zones = plan["zones"]
    library = []
    for group in MANIFEST["groups"]:
        if group["split"] == "train":
            series = read_pair(group)[0]["fault"]
            t = group["start_time"] // STEP
            library.append(
                (signature(series[t - WINDOW + 1 : t + 1]), zones[group["pipe_id"]])
            )
    results = []
    for i, case in enumerate(plan["tests"]):
        path = Path(f"obs-{i}.npz")
        gc.collect()
        start = perf_counter()
        error = False
        try:
            if not path.exists():
                np.savez_compressed(path, signals=simulate(case), protocol=digest(plan))
            with np.load(path, allow_pickle=False) as sample:
                assert str(sample["protocol"]) == digest(plan)
                obs = sample["signals"]
            t = perf_counter()
            at, candidates, near = rank(obs, library, plan["sensor"])
            ms = 1000 * (perf_counter() - t)
        except HydraulicConvergenceError:
            error = True
            at, candidates, near, ms = None, [], [], None
        z = zones[case["pipe_id"]]
        valid = at is not None and at >= case["start_time"]
        shares = [
            sum(plan["shares"][n] for n in proposal) for proposal in (candidates, near)
        ]
        assert max(shares) <= plan["limit"]
        results.append(
            {
                "zone": z,
                "at": at,
                "valid": valid,
                "error": error,
                "rank_ms": ms,
                "seconds": perf_counter() - start,
                "signature": candidates,
                "rule": near,
                "hit": valid and z in candidates,
                "baseline": valid and z in near,
                "shares": shares,
            }
        )
        write(Path("results.json"), results)
        if (i + 1) % 5 == 0:
            print(
                i + 1,
                "events",
                sum(r["hit"] for r in results),
                "vs",
                sum(r["baseline"] for r in results),
                flush=True,
            )
    print("Per zone, events, alerts, hits, baseline")
    for z in plan["shares"]:
        rows = [r for r in results if r["zone"] == z]
        print(
            z,
            len(rows),
            *[sum(r[k] for r in rows) for k in ("valid", "hit", "baseline")],
        )
    print("Disabled pending blinded field comparison")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("step", choices=["freeze", "run"])
    freeze() if parser.parse_args().step == "freeze" else run()
