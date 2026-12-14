"""Audit pair boundaries before model fitting. Labels are never stored in observations."""
from collections import Counter
from itertools import combinations

import numpy as np

from .config import OUTPUT, SENSORS, STEP, VERSIONS, digest, load, sha, write

FOLDER = OUTPUT / "dataset"


def read_pair(group):
    path = FOLDER / group["file"]
    labels = load(path.with_suffix(".labels.json"))
    if digest(labels) != group["label_hash"] or sha(path.read_bytes()) != group["sha256"]:
        raise ValueError("Dataset integrity check failed")
    with np.load(path, allow_pickle=False) as data:
        return dict(data), labels


def validate():
    report = load(FOLDER / "manifest.json")
    assert report["channels"] == SENSORS and report["versions"] == VERSIONS
    assert not report["rejected"]
    totals, pipes, profiles, hashes = {}, {}, {}, {}
    for split in ("train", "validation", "test", "demo"):
        counts = Counter()
        pipes[split], profiles[split], hashes[split] = set(), set(), set()
        for group in report["groups"]:
            if group["split"] != split:
                continue
            data, labels = read_pair(group)
            assert set(data) == {"normal", "fault"}
            for variant, series in data.items():
                assert np.isfinite(series).all() and series.shape == (group["duration"] // STEP + 1, 36)
                truth = labels[variant]
                assert len(truth) == group["planned_start"] // STEP
                assert truth == [int(variant == "fault" and t * STEP >= group["start_time"])
                                 for t in range(len(truth))]
                counts["positive"] += sum(truth)
                counts["negative"] += len(truth) - sum(truth)
                hashes[split].add(sha(series.tobytes()))
            counts["pairs"] += 1
            counts["surges"] += int(group["surge"])
            profiles[split].add((group["multiplier"], group["shift"]))
            pipes[split].add(group["pipe_id"])
        assert counts["positive"] and counts["negative"]
        totals[split] = dict(counts)
    for a, b in combinations(pipes, 2):
        assert pipes[a].isdisjoint(pipes[b]) and profiles[a].isdisjoint(profiles[b])
        assert hashes[a].isdisjoint(hashes[b])
    assert pipes["demo"] == {"p257"} and totals["test"]["surges"] > 0
    write(FOLDER / "audit.json", totals)
    print(totals)


if __name__ == "__main__":
    validate()
