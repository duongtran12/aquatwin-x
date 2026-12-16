# ruff: noqa: F811
import json
from concurrent.futures import ThreadPoolExecutor

from backend.tests.test_investigations import PATH, intake
from backend.tests.test_operations import api  # noqa: F401
from simulation.ltown.config import LEAK


def verified(pipe="p257"):
    return dict(
        LEAK,
        pipe_id=pipe,
        request_id="checked",
        verified_by="Lan",
        notes="Đã đối chiếu hiện trường",
        proof={
            "kind": "receipt",
            "reference": "BB-02",
            "reporter": "Đội 2",
            "observed_at": "2020-06-01T12:11:00+07:00",
            "endpoints": ["n350", "n351"] if pipe == "p257" else ["n155", "n159"],
            "reviewed": True,
        },
    )


def test_check_cannot_be_skipped(api):
    c, _ = api
    req = verified()
    for body in (
        {**req, "proof": None},
        {**req, "notes": "?"},
        {**req, "pipe_id": "p123"},
        {**req, "proof": {**req["proof"], "reviewed": False}},
    ):
        assert c.post("/api/cases", json=body).status_code == 422
    assert c.post("/api/cases", json=req).status_code == 200


def test_atomic_conversion_and_correction(api):
    c, store = api
    item = c.post(PATH, json=intake()).json()
    url = PATH + "/" + item["id"] + "/confirm"
    body = {**verified("p123"), "investigation_revision": 1}
    with ThreadPoolExecutor(2) as pool:
        replies = list(pool.map(lambda _: c.post(url, json=body), range(2)))
    assert all(r.status_code == 200 for r in replies)
    key = replies[0].json()["id"]
    assert replies[1].json()["id"] == key
    assert len(c.get("/api/cases").json()) == 1
    assert c.get(PATH + "/" + item["id"]).json()["case_id"] == key
    path = "/api/cases/" + key
    with store.transaction(True) as db:
        case = store.get(db, key)
        case.update(state="pending", plan_id="old", options=[{"plan_id": "old"}])
        db.execute(
            "UPDATE operation_cases SET payload=? WHERE id=?",
            (json.dumps(case), key),
        )
    edit = {
        **verified(),
        "revision": case["revision"],
        "request_id": case["request_id"],
    }
    assert c.patch(path, json=edit).status_code in (409, 422)
    edit["correction_reason"] = "Đối chiếu lại biên nhận BB-03"
    edit["proof"]["reference"] = "BB-03"
    corrected = c.patch(path, json=edit).raise_for_status().json()
    assert corrected["state"] == "draft" and corrected["plan_id"] is None
    assert corrected["corrections"][-1]["from"] == "p123"
    assert corrected["investigation_id"] == item["id"]
    assert c.patch(path, json=edit).status_code == 409
    assert c.get(PATH + "/" + item["id"]).json()["pipe_id"] == "p257"


def test_signal_proof_survives_failed_simulation(api, monkeypatch):
    from fastapi import HTTPException

    from backend.app.api import operations
    from backend.app.services.operations import encode

    c, store = api
    with store.transaction(True) as db:
        db.execute(
            "INSERT INTO operation_replays VALUES(?,?)",
            (
                "probe",
                encode(
                    {
                        "id": "probe",
                        "status": "alert",
                        "detected_at": 3600,
                        "score": 0.95,
                        "threshold": 0.9,
                        "model_version": "test",
                        "versions": store.current_versions(),
                    }
                ),
            ),
        )
    old = "/api/alerts/probe/verification"
    assert (
        c.post(
            old,
            json={
                "decision": "confirmed",
                "pipe_id": "p123",
                "note": "?",
                "operator": "Lan",
            },
        ).status_code
        == 422
    )
    item = (
        c.post(PATH, json=intake(source="signal", alert_id="probe"))
        .raise_for_status()
        .json()
    )
    link = PATH + "/" + item["id"]
    c1 = (
        c.post(link + "/confirm", json={**verified(), "investigation_revision": 1})
        .raise_for_status()
        .json()
    )
    assert c1["signals"] == ["probe"]
    assert c.get("/api/replays/probe").json()["case_id"] == c1["id"]
    url = "/api/cases/" + c1["id"]
    with store.transaction(True) as db:
        data = store.get(db, c1["id"])
        data.update(state="isolated_plan", isolation={"feasible": True})
        store.save(db, data)

    def unavailable(*_):
        raise HTTPException(503, "Real WNTR required")

    with monkeypatch.context() as patch:
        patch.setattr(operations, "compute", unavailable)
        for _ in range(2):
            assert (
                c.post(url + "/plans", json={"revision": data["revision"]}).status_code
                == 503
            )
    saved = c.get(url).json()
    assert saved["revision"] == data["revision"] and saved["proof"] == c1["proof"]
    assert not saved.get("plan_id")
    assert len(c.get(link).json()["sources"]) == 1
