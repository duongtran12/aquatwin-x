from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend.app.api.operations import operations
from backend.app.main import app
from backend.app.services.aquatwin_service import AquaTwinService
from backend.app.services.history import RunHistoryStore
from backend.app.services.operations import Operations, encode
from simulation.ltown.config import LEAK, MAINTENANCE, NETWORK, ROOT, write


@pytest.fixture()
def api(tmp_path):
    history = RunHistoryStore(tmp_path / "old.db")
    history.save("failure", "aquatwin_demo", "P3", "real", {}, {"old": True})
    service = AquaTwinService("real", history, tmp_path, tmp_path)
    raw = (ROOT / "L-TOWN.inp").read_bytes().replace(b"168:00", b"24:00")
    (tmp_path / f"{NETWORK}.inp").write_bytes(raw)
    write(tmp_path / f"{NETWORK}_valves.json", {"network": NETWORK, "valves": []})
    store = Operations(history, service)
    assert len(history.list()) == 1
    app.dependency_overrides[operations] = lambda: store
    try:
        with TestClient(app) as client:
            yield client, store
    finally:
        app.dependency_overrides.pop(operations)


def test_role_enforcement(api, monkeypatch, tmp_path):
    from backend.app.access import ROLES

    client, _ = api
    keys = tmp_path / "keys.json"
    write(keys, {r: "token-" + r for r in ROLES})
    monkeypatch.setenv("AQUATWIN_ACCESS_FILE", str(keys))
    assert client.get("/api/cases").status_code == 401
    assert client.get("/api/health").status_code == 200
    data = dict(MAINTENANCE, request_id="role")
    for role in ROLES:
        client.headers["Authorization"] = "Bearer token-" + role
        assert client.get("/api/session").json() == dict(role=role)
        response = client.post("/api/cases", json=data)
        if role == "engineer":
            assert response.raise_for_status().json()["actor"] == role
        else:
            assert response.status_code == 403
        if role != "lead":
            decision = dict(action="approve", revision=1, operator="lead", plan_id="fake", reason="test")
            assert client.post("/api/cases/missing/decision", json=decision).status_code == 403
        if role != "field":
            observation = dict(action="repair", revision=1, operator="field", minute=1,
                               note="test", event_id="1", checksum="test")
            assert client.post("/api/cases/missing/field", json=observation).status_code == 403
    client.headers["Authorization"] = "Bearer token-viewer"
    assert client.get("/api/cases").raise_for_status().json() == []
    client.headers["Authorization"] = "Bearer token-engineer"
    assert len(client.get("/api/cases").raise_for_status().json()) == 1


def test_maintenance_and_revision(api):
    client, _ = api
    data = dict(MAINTENANCE, request_id="schedule")
    case = client.post("/api/cases", json=data).raise_for_status().json()
    assert client.post("/api/cases", json=data).json() == case
    url = "/api/cases/" + case["id"]
    assert client.get(url).json() == case
    for change in (dict(network_id="elsewhere"), dict(planned_end=3600), dict(pipe_id="invalid")):
        assert client.post("/api/cases", json={**data, **change, "request_id":"bad"}).status_code == 422
    change = dict(data, revision=1, planned_end=15000)
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: client.patch(url, json=change).status_code, range(2)))
    assert sorted(results) == [200, 409]
    assert client.get(url).json()["revision"] == 2
    from backend.tests.test_leak_proof import verified
    leak = verified()
    assert client.post("/api/cases", json=leak).json()["pipe_id"] == "p257"


def test_verification_is_atomic(api):
    client, store = api
    with store.transaction(True) as db:
        for key in ("x", "y"):
            alert = dict(id=key, versions=store.current_versions(), status="new", detected_at=3600,
                         score=.95, threshold=.9, model_version="test")
            db.execute("INSERT INTO operation_replays VALUES(?,?)", (key, encode(alert)))
    url = "/api/alerts/x/verification"
    decision = dict(decision="monitoring", operator="Lan", note="Check")
    assert client.post(url, json=decision).status_code == 422
    decision["due"] = "2099-12-01T10:00:00+07:00"
    assert client.post(url, json=decision).json()["status"] == "monitoring"
    from backend.tests.test_leak_proof import verified
    confirmed = dict(decision, decision="confirmed", pipe_id="p257", proof=verified()["proof"])
    assert client.post(url, json=dict(confirmed, pipe_id="missing")).status_code == 422
    with ThreadPoolExecutor(2) as pool:
        ids = list(pool.map(lambda _: client.post(url, json=confirmed).json()["id"], range(2)))
    assert ids[0] == ids[1]
    assert client.post(url, json=decision).status_code == 409
    rejected = dict(decision, decision="false_alarm")
    assert client.post("/api/alerts/y/verification", json=rejected).json()["status"] == "false_alarm"
    assert len(client.get("/api/cases").json()) == 1


def test_replay_order_and_missing_data(api, monkeypatch):
    import numpy as np
    from backend.app.services import replay

    client, _ = api
    samples = np.ones((24, 36))
    samples[0, 2] = np.nan
    model = dict(threshold=.9, consecutive=2, model_version="v1")
    monkeypatch.setattr(replay, "inputs", lambda mode: (model, samples, "input"))
    monkeypatch.setattr(replay, "score", lambda m, x: .97)
    stream = client.post("/api/replays", json={"mode":"exercise"}).raise_for_status().json()
    url = "/api/replays/" + stream["id"]
    def tick(i):
        return client.post(url + "/tick", json={"index":i})
    assert tick(2).status_code == 409
    assert tick(0).json()["samples"][0]["state"] == "missing"
    assert len(tick(0).json()["samples"]) == 1
    for i in range(1, 8):
        assert tick(i).json()["detected_at"] is None
    for i in range(8, 11):
        assert tick(i).json()["detected_at"] == 2400
    assert "pipe_id" not in client.get(url).text
    model["model_version"] = "v2"
    assert tick(11).status_code == 409


def test_broken_model_does_not_block_maintenance(api, monkeypatch):
    from backend.app.services import replay
    client, _ = api
    def broken():
        raise ValueError("Bad checksum")
    monkeypatch.setattr(replay, "load_model", broken)
    assert client.post("/api/replays", json={"mode":"normal"}).status_code == 503
    assert client.post("/api/cases", json=dict(MAINTENANCE, request_id="ok")).status_code == 200


def test_replay_disagreement():
    import numpy as np
    from unittest.mock import patch
    from backend.app.services.replay import compare_replay
    event = dict(mode="exercise", checksum="reference")
    ref = np.ones((24, 36))
    with patch("backend.app.services.replay.source", return_value=(ref, "reference")):
        assert compare_replay(event, LEAK, ref)["matched"]
        with pytest.raises(ValueError):
            compare_replay(event, LEAK, ref + .1)
        assert not compare_replay(event, dict(LEAK, pipe_id="p1"), ref)["matched"]


def test_custom_scenario_isolation_and_archive(api, monkeypatch):
    import numpy as np
    from backend.app.services import exercises, replay
    from backend.app.access import person, unit
    client, store = api
    path = "/api/replays/scenarios"
    body = dict(name="Morning", pipe_id="p726", start_time=2700, area_mm2=300, position_percent=45)
    model = dict(threshold=.9, consecutive=2, model_version="v1")
    monkeypatch.setattr(replay, "checked_model", lambda: model)
    monkeypatch.setattr(store.service, "runtime_status", lambda: dict(
        effective_mode="real", wntr_available=True, synthetic_data=False))
    monkeypatch.setattr(exercises, "simulate", lambda b: np.full((24,36), b.area_mm2))
    one = client.post(path,json=body).raise_for_status().json()
    two = client.post(path,json=dict(body,name="Night",area_mm2=80)).raise_for_status().json()
    assert client.post(path,json=body).json()==one
    assert client.post(path,json=dict(body,area_mm2=99)).status_code==409
    assert client.get(path).json()==[two,one]
    for fields in [dict(pipe_id="PUMP_1"),dict(area_mm2=0),dict(start_time=1900),
                   dict(position_percent=97),dict(name="  ")]:
        assert client.post(path,json={**body,**fields}).status_code==422
    args = dict(mode="exercise",scenario_id=one["id"])
    assert client.post("/api/replays",json=dict(args,mode="normal")).status_code==422
    for var in (person,unit):
        token=var.set("other")
        try:
            assert client.get(path).json()==[]
            assert client.post("/api/replays",json=args).status_code==404
            assert client.delete(path+"/"+one["id"]).status_code==404
        finally:
            var.reset(token)
    stream=client.post("/api/replays",json=args).raise_for_status().json()
    assert "pipe_id" not in str(stream) and not stream["samples"]
    assert stream["assumptions"]["area"]==.0003
    other=client.post("/api/replays",json={**args,"scenario_id":two["id"]}).json()
    assert stream["checksum"] != other["checksum"]
    assert client.delete(path+"/"+one["id"]).is_success
    assert client.get(path).json()==[two]
    assert client.post("/api/replays",json=args).status_code==404
    for r,value in [(stream,300),(other,80)]:
        url="/api/replays/"+r["id"]+"/tick"
        tick=client.post(url,json={"index":0}).raise_for_status().json()
        assert tick["samples"][0]["values"]==[value]*36
    case={**LEAK,**stream["assumptions"],"pipe_id":"p726"}
    assert replay.compare_replay(stream,case,np.full((24,36),300),store)["matched"]
    assert not replay.compare_replay(stream,LEAK,np.ones((24,36)),store)["matched"]
    with store.transaction(True) as db:
        db.execute("UPDATE leak_exercises SET observations=x'00'")
    assert client.post(url,json={"index":1}).status_code==409
    monkeypatch.setattr(exercises,"simulate",lambda b: np.ones((23,36)))
    assert client.post(path,json=dict(body,name="Incomplete")).status_code==503
    assert client.get(path).json()==[two]


def test_scenario_role_permissions(api,monkeypatch,tmp_path):
    from backend.app.access import ROLES
    client,_=api
    keys=tmp_path/"replay-roles.json"
    write(keys,{r:"token-"+r for r in ROLES})
    monkeypatch.setenv("AQUATWIN_ACCESS_FILE",str(keys))
    path="/api/replays/scenarios"
    for role in ROLES:
        client.headers["Authorization"]="Bearer token-"+role
        assert client.get(path).status_code==(200 if role=="engineer" else 403)
        if role!="engineer":
            assert client.delete(path+"/test").status_code==403
