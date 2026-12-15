"""Run in a disposable copy of a restored delivery, outside the running API."""
import sys
from math import isclose
from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.services.replay import inputs
from simulation.ltown.config import INP, load, sha, digest
from simulation.ltown.impact import calculate


def compare(actual, archived, maxima, field=""):
    """Exact states and times. WNTR sparse solves can differ below display precision."""
    if actual == archived:
        return
    if isinstance(actual, dict):
        assert actual.keys() == archived.keys(), field
        for k, value in actual.items():
            compare(value, archived[k], maxima, field if field == "flow_m3_s" else k)
        return
    limits = {"pressure_m": 1.1e-5, "loss_m3": 1e-7, "flow_m3_s": 1e-10,
              "delivered_m3_s": 1e-10, "leak_m3_s": 1e-10}
    assert field in limits and isclose(actual, archived, rel_tol=0, abs_tol=limits[field]), (
        field, actual, archived)
    maxima[field] = max(maxima.get(field, 0), abs(actual - archived))


def verify(folder):
    manifest = load(folder / "checks.json")
    model, _, _ = inputs("exercise")
    with TestClient(app) as api:
        assert api.get("/api/health/runtime").json()["runtime"]["effective_mode"] == "real"
        for entry in manifest["cases"]:
            pipe = entry["pipe"]
            url = "/api/cases/" + entry["id"]
            doc = load(folder / (pipe + "-report.json"))
            case = doc["case"]
            assert api.get(url).raise_for_status().json() == case
            assert case["versions"]["inp_hash"] == sha(INP.read_bytes())
            assert case["versions"]["valve_version"] == digest(doc["inputs"]["valves"])
            if case["alert"]:
                assert model["model_version"] == case["alert"]["model_version"]
            summary, phases, _, _ = calculate(case)
            maxima = {}
            for key in ("intervals", "trends", "comparison", "warnings", "controls"):
                compare(summary[key], doc["summary"][key], maxima, key)
            actual = phases["plan"][24]
            original = api.get("/api/plans/" + entry["plan"] + "/impact?seconds=7200")
            compare(actual, original.raise_for_status().json(), maxima)
            print(pipe, "restored", entry["id"], "revision", case["revision"],
                  "WNTR replay OK", actual["counts"], "max difference", maxima)
        # Simulate a newer input on a disposable store. Keep the actual file intact.
        from unittest.mock import patch
        from backend.app.services.aquatwin_service import AquaTwinService
        with patch.object(AquaTwinService, "_network_path", return_value=Path(__file__)):
            for entry in manifest["cases"]:
                url = "/api/cases/" + entry["id"] + "/report?revision=" + str(entry["revision"])
                saved = api.get(url).raise_for_status().json()
                assert saved == load(folder / (entry["pipe"] + "-report.json"))
                print(entry["pipe"], "archived report unchanged with replacement network")
    print("Detector", model["model_version"])


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
