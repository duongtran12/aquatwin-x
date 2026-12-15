"""Train on the training split, select alarm policy on validation, then freeze."""
import argparse
from time import perf_counter

import numpy as np
from scipy.optimize import minimize
from scipy.special import expit

from .config import OUTPUT, SENSORS, STEP, VERSIONS, digest, load, write
from .detector import FEATURES, MODEL, WINDOW, alert_starts, features, load_model, score
from .validate_dataset import FOLDER, read_pair, validate


def samples(split):
    report = load(FOLDER / "manifest.json")
    for group in report["groups"]:
        if group["split"] != split:
            continue
        pair, labels = read_pair(group)
        for name, truth in labels.items():
            x = pair[name][:len(truth)]
            rows = [features(x[t-WINDOW:t]) for t in range(WINDOW, len(x)+1)]
            yield np.vstack(rows), np.array(truth[WINDOW-1:]), group["surge"]


def fit():
    rows = list(samples("train"))
    x = np.vstack([row[0] for row in rows])
    y = np.concatenate([row[1] for row in rows])
    mean = x.mean(axis=0)
    scale = x.std(axis=0).clip(min=1e-8)
    x = (x - mean) / scale
    weights = len(y) / (2 * np.bincount(y)[y])

    def objective(params):
        w = params[:-1]
        logits = x @ w + params[-1]
        loss = weights @ (np.logaddexp(0, logits) - y * logits) + .5 * (w @ w)
        residual = weights * (expit(logits) - y)
        return loss, np.r_[x.T @ residual + w, residual.sum()]

    result = minimize(objective, np.zeros(x.shape[1]+1), jac=True, method="L-BFGS-B")
    if not result.success:
        raise RuntimeError(result.message)
    return dict(method="Logistic Regression", mean=mean.tolist(), scale=scale.tolist(),
                weights=result.x[:-1].tolist(), bias=float(result.x[-1]), channels=SENSORS,
                features=FEATURES, versions=VERSIONS, train_windows=len(y))


def evaluate(rows, threshold, consecutive):
    tp = tn = fp = fn = hits = events = false_alarms = negative_samples = 0
    delays = []
    surge_false = 0
    for values, truth, surge in rows:
        predictions = values >= threshold
        tp += int(np.sum(predictions & (truth == 1)))
        tn += int(np.sum(~predictions & (truth == 0)))
        fp += int(np.sum(predictions & (truth == 0)))
        fn += int(np.sum(~predictions & (truth == 1)))
        alarms = list(alert_starts(values, threshold, consecutive))
        negative_samples += int((truth == 0).sum())
        false_alarms += sum(1 for t in alarms if not truth[t])
        if surge and not truth.any():
            surge_false += len(alarms)
        if truth.any():
            events += 1
            first = next((t for t in alarms if truth[t]), None)
            if first is not None:
                hits += 1
                delays.append(int(first - np.argmax(truth)) * STEP)
    return dict(threshold=float(threshold), consecutive=consecutive, events=events,
                detected=hits, missed=events-hits, false_alarms=false_alarms,
                normal_hours=negative_samples*STEP/3600,
                false_per_normal_day=round(false_alarms * 86400 / (negative_samples * STEP), 3),
                surge_control_false_alarms=surge_false, delays_s=delays,
                sample_confusion=dict(tp=tp, tn=tn, fp=fp, fn=fn),
                precision=tp/max(1,tp+fp), recall=tp/max(1,tp+fn), f1=2*tp/max(1,2*tp+fp+fn))


def scored(model, data, rule):
    return [(x[:, FEATURES.index("pressure_drop")] if rule else score(model, x), y, surge)
            for x, y, surge in data]


def select_policy(model, data, rule):
    rows = scored(model, data, rule)
    thresholds = np.geomspace(.05, 10, 45) if rule else np.linspace(.1, .98, 45)
    trials = [evaluate(rows, level, count) for level in thresholds for count in (1, 2, 3)]
    return min(trials, key=lambda r: (r["missed"] + r["false_alarms"], r["false_alarms"],
                                     sum(r["delays_s"]), -r["f1"]))


def train():
    started = perf_counter()
    validate()
    model = fit()
    data = list(samples("validation"))
    policies = {name: select_policy(model, data, name == "rule") for name in ("rule", "model")}
    model.update(threshold=policies["model"]["threshold"], consecutive=policies["model"]["consecutive"],
                 baseline_rule=policies["rule"], dataset_hash=digest(load(FOLDER / "manifest.json")))
    model["model_version"] = digest(model)
    write(MODEL, model)
    restored = load_model()
    for x, _, _ in data:
        np.testing.assert_array_equal(score(model, x), score(restored, x))
    write(OUTPUT / "validation.json", dict(policies=policies, seconds=perf_counter()-started,
                                          reloaded=True, model_version=model["model_version"]))
    print(policies)


def test():
    model = load_model()
    assert model["dataset_hash"] == digest(load(FOLDER / "manifest.json"))
    report = {"model_version": model["model_version"]}
    for split in ("test", "demo"):
        data = list(samples(split))
        report[split] = {}
        for name, policy in (("rule", model["baseline_rule"]), ("model", model)):
            rows = scored(model, data, name == "rule")
            report[split][name] = evaluate(rows, policy["threshold"], policy["consecutive"])
    write(OUTPUT / "evaluation.json", report)
    print(report)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("fit", "evaluate"))
    args = parser.parse_args()
    if args.command == "fit":
        train()
    else:
        test()
