from backend.app.api import operations
from backend.tests.test_shift import prepare

pytest_plugins = ["backend.tests.test_operations"]


def test_cancel_during_solve_keeps_cancelled_revision(api, monkeypatch, tmp_path):
    client, store, c = prepare(api, monkeypatch, tmp_path)
    path = "/api/cases/" + c["id"]
    with store.transaction(True) as db:
        c.update(state="isolated_plan", isolation={"feasible": True, "actions": []})
        case = store.save(db, c)

    def cancel(*_):
        with store.transaction(True) as db:
            live = store.get(db, c["id"])
            live["state"] = "cancelled"
            store.save(db, live)
        return {"run_id": "discard"}, []

    monkeypatch.setattr(operations, "compute", cancel)
    monkeypatch.setattr(operations, "rank", lambda *_: {})
    for _ in range(2):
        assert (
            client.post(
                path + "/plans", json={"revision": case["revision"]}
            ).status_code
            == 409
        )
    assert not operations.pending
    assert client.get(path).json()["state"] == "cancelled"
    with store.transaction() as db:
        assert not db.execute(
            "select 1 from run_history where run_id='discard'"
        ).fetchone()
    result = client.get("/api/work-items?bucket=done").json()
    assert result["items"][0]["task"] == "cancelled"
