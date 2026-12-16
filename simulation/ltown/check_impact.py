"""Verify both flows via the public API and retain run summaries and selected frames."""
from time import perf_counter
from uuid import uuid4

from fastapi.testclient import TestClient

from backend.app.main import app
from .config import LEAK, MAINTENANCE, OUTPUT, write


def exercise(client, body):
    record = client.post("/api/cases", json=dict(body, request_id=uuid4().hex)).raise_for_status().json()
    url = "/api/cases/" + record["id"]
    draft = client.post(url + "/isolation", json={"revision":1}).raise_for_status().json()
    assert draft["isolation"]["feasible"]
    start = perf_counter()
    record = client.post(url + "/plans", json={"revision":2}).raise_for_status().json()
    elapsed = perf_counter() - start
    assert client.get(url).json() == record
    endpoint = "/api/plans/" + record["plan_id"] + "/impact"
    summary = client.get(endpoint).raise_for_status().json()
    assert summary["runtime"]["effective_mode"] == "real" and not summary["warnings"]
    assert client.get("/api/history/" + record["plan_id"]).json()["result"] == summary
    assert len(summary["times"]) == 73
    snapshots = {}
    for t in [3300, 3600, 6900, 7200, 14100, 14400, 21600]:
        response = client.get(endpoint, params={"seconds":t}).raise_for_status()
        frame = response.json()
        closed = 7200 <= t < 14400
        assert all(value == closed for value in frame["valve_closed"].values())
        leak = body["type"] == "leak"
        assert frame["counts"].get("out", 0) == (5 if closed and leak else 0)
        assert (frame["leak_m3_s"] > 1e-9) == (leak and 3600 <= t < 7200)
        snapshots[t] = {**{k:frame[k] for k in ["counts","closed","valve_closed","leak_m3_s"]},
                        "n1":frame["nodes"]["n1"], "bytes":len(response.content)}
    assert client.get(endpoint, params={"seconds":1}).status_code == 404
    write(OUTPUT / (body["type"] + "-api.json"),
          dict(case=record, plan=summary, snapshots=snapshots, elapsed=elapsed))
    print(body["type"], record["id"], summary["comparison"], elapsed, flush=True)


if __name__ == "__main__":
    with TestClient(app) as api:
        exercise(api, dict(LEAK, verified_by="LT06", notes="Exercise",proof={"kind":"receipt","reference":"LT06","reporter":"LT06","observed_at":"2020-01-01T01:45:00+07:00","endpoints":["n350","n351"],"reviewed":True}))
        exercise(api, MAINTENANCE)
