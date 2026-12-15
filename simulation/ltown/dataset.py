"""Generate paired L-Town samples, splitting by scenario, location and demand profile."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from time import perf_counter

import numpy as np

from simulation.engine.simulator import HydraulicConvergenceError, get_wntr_status
from .config import LEAK, OUTPUT, SENSORS, STEP, VERSIONS, digest, sha, write
from .hydraulics import add_leak, network, readings, solve

SEED = 25704
# Pipe groups include distal branches, loops and trunks, disjoint from the demo.
PIPES = {
    "train": "p7 p254 p193 p277 p280 p331 p426 p427 p455 p514 p523 p586 p653 p654 p680 p710 p721 p762",
    "validation": "p12 p142 p800 p810 p827 p879",
    "test": "p258 p267 p123 p698 p310 p501",
}


def cases():
    rng = np.random.default_rng(SEED)
    groups = []
    for split, pipes in PIPES.items():
        for pipe in pipes.split():
            idx = len(groups)
            start = int(rng.integers(6, 14)) * STEP
            groups.append(dict(
                split=split, pipe_id=pipe, start_time=start, position_percent=int(rng.integers(20, 80)),
                area=float(rng.choice([.00012, .00022, .00035, .0005])), duration=7200,
                planned_start=7200, planned_end=7200,
                multiplier=round(float(rng.uniform(.88, 1.08)), 6),
                shift=(idx + 1) * 1800, surge=idx % 3 == 0,
            ))
    groups.append(dict(LEAK, split="demo", multiplier=1., shift=0, surge=False))
    return groups


def generate(group):
    started = perf_counter()
    net = network(group["duration"], group["multiplier"], group["shift"], group["surge"])
    try:
        normal = readings(solve(net))
        # Rebuild, as controls and tanks have advanced in the first run.
        net = network(group["duration"], group["multiplier"], group["shift"], group["surge"])
        leaking, _ = add_leak(net, group)
        fault = readings(solve(leaking))
    except HydraulicConvergenceError as error:
        return {"group": group, "error": str(error)}
    if group["split"] != "demo":
        # Independent observation noise, never added to the underlying hydraulic state.
        rng = np.random.default_rng(SEED + group["shift"])
        for series in (normal, fault):
            series[:, :-3] += rng.normal(0, .02, series[:, :-3].shape)
            series[:, -3:] += rng.normal(0, .00002, series[:, -3:].shape)
    return {"group": group, "normal": normal, "fault": fault, "seconds": perf_counter() - started}


def build(pilot=False, workers=3):
    groups = cases()
    if pilot:
        groups = groups[:1]
    assert len(set(g["pipe_id"] for g in groups)) == len(groups)
    assert len(set(g["shift"] for g in groups)) == len(groups)
    folder = OUTPUT / ("pilot" if pilot else "dataset")
    folder.mkdir(parents=True, exist_ok=True)
    started = perf_counter()
    report = dict(versions=VERSIONS, channels=SENSORS, seed=SEED, wntr=get_wntr_status(),
                  noise_sd={"pressure_m": .02, "flow_m3_s": .00002, "demo": 0},
                  rejected=[], groups=[], step_s=STEP)
    fingerprints = set()
    with ProcessPoolExecutor(max_workers=workers) as pool:
        for i, result in enumerate(pool.map(generate, groups)):
            group = result["group"]
            if "error" in result:
                report["rejected"].append(result)
                print(result, flush=True)
                continue
            features = folder / f"series-{i:02d}.npz"
            stop = group["planned_start"] // STEP
            normal, fault = result["normal"], result["fault"]
            assert len(normal) == len(fault) and normal.shape[1] == len(SENSORS)
            assert sha(normal.tobytes()) not in fingerprints
            fingerprints.add(sha(normal.tobytes()))
            np.savez_compressed(features, normal=normal, fault=fault)
            labels = {"normal": [0] * stop, "fault": [int(t * STEP >= group["start_time"]) for t in range(stop)]}
            assert set(labels["fault"]) == {0, 1}
            write(features.with_suffix(".labels.json"), labels)
            report["groups"].append(dict(group, file=features.name, sha256=sha(features.read_bytes()),
                                         label_hash=digest(labels), seconds=round(result["seconds"], 2),
                                         samples=2 * stop, positive=sum(labels["fault"])))
            print(i, group["pipe_id"], round(result["seconds"], 2), features.stat().st_size, flush=True)
    report["wall_seconds"] = round(perf_counter() - started, 2)
    report["rejection_rate"] = len(report["rejected"]) / len(groups)
    write(folder / "manifest.json", report)
    if report["rejected"]:
        raise RuntimeError("Review failed scenarios before fitting")
    print("Pairs:", len(groups), "seconds:", report["wall_seconds"])


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--pilot", action="store_true")
    cli.add_argument("--workers", type=int, default=3)
    build(**vars(cli.parse_args()))
