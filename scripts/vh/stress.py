"""Adverse signals on a disposable copy. Run after validate and evaluate."""

import gc
from pathlib import Path

import numpy as np

from simulation.ltown.config import OUTPUT, STEP, load, write
from simulation.ltown.dataset import generate
from simulation.ltown.detector import WINDOW, features, load_model
from simulation.ltown.train import evaluate, scored
from simulation.ltown.validate_dataset import FOLDER, read_pair


def main():
    model = load_model()
    assert load(Path("reference.json")) == load(OUTPUT / "evaluation.json")
    manifest = load(FOLDER / "manifest.json")
    r = {k: manifest[k] for k in ("seed", "noise_sd", "rejected")}
    r["version"] = model["model_version"]
    r["splits"] = {
        s: [g["pipe_id"] for g in manifest["groups"] if g["split"] == s]
        for s in ("train", "validation", "test", "demo")
    }
    test = [g for g in manifest["groups"] if g["split"] == "test"]
    missing = 0
    for g in test:
        pair, _ = read_pair(g)
        for k in range(36):
            x = pair["fault"][:WINDOW].copy()
            x[-1, k] = np.nan
            assert features(x) is None
            missing += 1
    r["abstentions"] = missing
    for name, settings in (
        ("reference", {}),
        ("small", {"area": 0.00004}),
        ("high_demand", {"multiplier": 1.25, "shift": 6 * 3600}),
        ("surge", {"surge": True}),
    ):
        rows = []
        if Path("stress.json").exists():
            previous=load(Path("stress.json"))
            if previous["version"]==r["version"] and name in previous and previous[name]["settings"]==settings:
                r[name]=previous[name]
                continue
        errors = []
        for index, g in enumerate(test):
            pair, labels = read_pair(g)
            if settings:
                group = {**g, **settings}
                if name == "high_demand":
                    group["shift"] += index * STEP
                gc.collect()
                pair = generate(group)
                if "error" in pair:
                    errors.append(g["pipe_id"])
                    continue
            for variant, truth in labels.items():
                series = pair[variant]
                x = np.vstack(
                    [
                        features(series[i - WINDOW : i])
                        for i in range(WINDOW, len(truth) + 1)
                    ]
                )
                rows.append(
                    (
                        x,
                        np.array(truth[WINDOW - 1 :]),
                        settings.get("surge", g["surge"]),
                    )
                )
        result = {"errors": errors, "settings": settings}
        for key, policy in (("rule", model["baseline_rule"]), ("model", model)):
            data = scored(model, rows, key == "rule")
            if not data:
                continue
            stats = evaluate(data, policy["threshold"], policy["consecutive"])
            stats["missed_pipes"] = [
                pipe["pipe_id"]
                for pipe, row in zip(
                    [g for g in test if g["pipe_id"] not in errors],
                    data[1::2],
                    strict=True,
                )
                if evaluate([data[0], row], policy["threshold"], policy["consecutive"])[
                    "missed"
                ]
            ]
            result[key] = stats
            print(
                name,
                key,
                stats["detected"],
                stats["events"],
                "FP",
                stats["false_alarms"],
                "miss",
                stats["missed_pipes"],
                flush=True,
            )
        r[name] = result
        write(Path("stress.json"), r)
    print("Abstentions", missing)


if __name__ == "__main__":
    main()
