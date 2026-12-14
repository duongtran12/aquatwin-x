"""Import the bundled BattLeDIM model through the same API as the dashboard."""
from time import perf_counter

from fastapi.testclient import TestClient

from backend.app.dependencies import get_aquatwin_service
from backend.app.main import app
from .config import (CONFIG, DATA, FLOW, INP, INP_SHA, NETWORK, OUTPUT, PRESSURE,
                     RAW_SHA, ROOT, STEP, sha, versions, write)


def check_channels():
    audit = DATA / "processed/open-data-audit"
    checks = {}
    for name, expected in (("flow", FLOW), ("pressure", PRESSURE)):
        path = audit / f"ltown_2019_{name}_simulated.csv"
        if path.exists():
            with path.open(encoding="utf-8-sig") as f:
                assert f.readline().strip().split(";") == ["Timestamp", *expected]
            checks[name] = sha(path.read_bytes())
    return checks


def prepare():
    raw = (ROOT / "L-TOWN.inp").read_bytes()
    assert sha(raw) == RAW_SHA
    inp = raw.replace(b"168:00", b"24:00", 1)
    assert sha(inp) == INP_SHA
    started = perf_counter()
    with TestClient(app) as client:
        runtime = client.get("/api/health/runtime").raise_for_status().json()["runtime"]
        assert runtime["effective_mode"] == "real" and runtime["wntr_available"]
        assert not runtime["synthetic_data"]
        if INP.exists():
            if sha(INP.read_bytes()) != INP_SHA:
                raise ValueError("Existing network differs from pinned version")
            response = client.get(f"/api/networks/{NETWORK}")
        else:
            response = client.post("/api/networks/import", files={"file": ("L-TOWN-24H.inp", inp)})
        model = response.raise_for_status().json()
        assert model["network"]["name"] == NETWORK
        assert set(PRESSURE) <= {n["id"] for n in model["elements"]["nodes"]}
        assert set(FLOW) <= {l["id"] for l in model["elements"]["links"]}
        baseline = client.post("/api/simulations/baseline", json={"network_id": NETWORK})
        result = baseline.raise_for_status().json()
        frames = result["time_steps"]
        assert [f["time_seconds"] for f in frames] == list(range(0, 86401, STEP))
        assert result["runtime"]["mode"] == "real" and not result["runtime"]["synthetic_data"]
        report = {
            **versions(get_aquatwin_service()), "source": "Vrachimis et al., BattLeDIM 2020",
            "doi": "10.5281/zenodo.4017659", "license": "CC BY 4.0", "raw_sha256": RAW_SHA,
            "change": "Duration 168:00 to 24:00", "source_units": "CMH",
            "channels": {"pressure_m": PRESSURE, "flow_m3_s": FLOW},
            "optional_csv_headers_checked": check_channels(),
            "exercise": CONFIG, "runtime": runtime, "import_or_get": response.status_code,
            "network": model["network"], "valve_source": model["valve_source"],
            "isolation_valves": len(model["valves"]), "baseline_http": baseline.status_code,
            "baseline_use": "24h stock INP import smoke test, before exercise pressure override",
            "frames": len(frames), "last_s": frames[-1]["time_seconds"],
            "seconds": round(perf_counter() - started, 2), "bytes": len(baseline.content),
        }
    write(OUTPUT / f"prepare-{response.status_code}.json", report)
    print(response.status_code, report["frames"], runtime, report["seconds"])


if __name__ == "__main__":
    prepare()
