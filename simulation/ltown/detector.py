"""Causal leak detector. The model file contains numeric parameters only."""
import numpy as np
from scipy.special import expit

from .config import OUTPUT, SENSORS, VERSIONS, digest, load

MODEL = OUTPUT / "detector.json"
WINDOW = 7
FEATURES = ["local_drop_15", "local_drop_30", "peak_local_drop", "peak_flow_rise",
            "pressure_drop", "inflow_delta", "pressure_spread"]


def features(window):
    """Compare each point to its own recent history and to the network median."""
    x = np.asarray(window, dtype=float)
    if x.shape != (WINDOW, len(SENSORS)) or not np.isfinite(x).all():
        return None
    pressure, flow = x[:, :-3], x[:, -3:] * 1000
    drop = -np.diff(pressure, axis=0)
    local = drop - np.median(drop, axis=1, keepdims=True)
    delta = pressure[0] - pressure[-1]
    return np.array([
        local[-3:].sum(axis=0).max(), local.sum(axis=0).max(), local.max(),
        np.diff(flow, axis=0).max(), delta.max(), (flow[-1] - flow[0]).sum(),
        np.std(delta),
    ])


def load_model(path=MODEL):
    model = load(path)
    checksum = model.pop("model_version")
    if (checksum != digest(model) or model["channels"] != SENSORS
            or model["versions"] != VERSIONS or model["features"] != FEATURES):
        raise ValueError("Detector version or input schema mismatch")
    model["model_version"] = checksum
    return model


def score(model, values):
    x = (np.asarray(values) - model["mean"]) / model["scale"]
    return expit(x @ model["weights"] + model["bias"])


def alert_starts(scores, threshold, consecutive):
    """Coalesce each run of elevated scores, resetting on missing data."""
    streak = 0
    for index, value in enumerate(scores):
        streak = streak + 1 if value is not None and value >= threshold else 0
        if streak == consecutive:
            yield index
