"""Run in a disposable copy of a restored delivery, outside the running API."""
import sys
from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.services.replay import inputs
from simulation.ltown.config import INP, load, sha, digest
from simulation.ltown.impact import calculate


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
            for key in ("intervals", "trends", "comparison", "warnings", "controls"):
                assert summary[key] == doc["summary"][key], key
            actual = phases["plan"][24]
            original = api.get("/api/plans/" + entry["plan"] + "/impact?seconds=7200")
            assert actual == original.raise_for_status().json()
            print(pipe, "restored", entry["id"], "revision", case["revision"],
                  "WNTR replay OK", actual["counts"])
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
