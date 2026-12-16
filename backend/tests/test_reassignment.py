# ruff: noqa: F811
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_shift import approved, receive, send, due, role
from backend.tests.test_vh_access import actor
from backend.app.access import directory


def test_atomic_receive_or_recall(api, monkeypatch, tmp_path):
    c, item = approved(api, monkeypatch, tmp_path)
    receive(c, item)
    transfer = send(
        c,
        item,
        "transfer",
        recipient="Chi",
        completed="Đã nhận",
        exception="không",
        evidence="sổ ca",
        due=due,
    )
    path = "/api/cases/" + item["id"] + "/coordination"

    def race(role_name, operator, action):
        with actor(role_name, operator):
            return c.post(
                path,
                json=dict(
                    operator=operator,
                    action=action,
                    note="Không liên lạc",
                    revision=item["revision"],
                    event_id=uuid4().hex,
                    reference=transfer["event_id"],
                    checksum="frozen",
                    evidence="Đã đối chiếu sổ ca",
                ),
            )

    # Test personal access with a real assigned user, including the previous recipient.
    store = api[1]
    with store.transaction(True) as db:
        item["dispatch"]["assignee_id"] = "Lan"
        item["handoff"]["assignee_id"] = "Chi"
        store.save(db, item)
    with ThreadPoolExecutor(2) as pool:
        calls = [
            pool.submit(race, "field", "Chi", "receive"),
            pool.submit(race, "lead", "Lead", "recall"),
        ]
    results = [f.result() for f in calls]
    assert sorted(r.status_code for r in results) in ([200, 409], [200, 403])
    winner = next(r.json() for r in results if r.status_code == 200)
    assert not winner.get("handoff")
    assert winner["dispatch"]["assignee_id"] == (
        "Chi" if results[0].status_code == 200 else "Lan"
    )


def test_supersede_hold_resume(api, monkeypatch, tmp_path):
    client, c = approved(api, monkeypatch, tmp_path)
    token = directory.set({"Lan": "field", "Chi": "field", "Minh": "field"})
    try:
        receive(client, c)
        send(client, c, "isolate", field=True, asset="v1", minute=120)
        shift = send(
            client,
            c,
            "transfer",
            recipient="Chi",
            due=due,
            completed="v1",
            exception="none",
            evidence="sổ ca",
        )
        ref = shift["event_id"]
        send(client, c, "recall", 403, reference=ref)
        role(client, "lead")
        send(client, c, "recall", 422, reference=ref, note="?")
        hand = send(
            client,
            c,
            "recall",
            reference=ref,
            evidence="Kiểm tra thực địa",
            recipient="Minh",
            due=due,
        )
        assert c["handoff"]["recipient"] == "Minh"
        assert c["dispatch"]["assignee_id"] == "Lan"
        role(client, "field")
        send(client, c, "receive", 409, operator="Chi", reference=ref)
        send(client, c, "receive", operator="Minh", reference=hand["event_id"])
        assert c["dispatch"]["assignee_id"] == "Minh"
        role(client, "lead")
        hold = send(client, c, "hold", reference=c["dispatch"]["event_id"])
        role(client, "field")
        send(
            client,
            c,
            "isolate",
            409,
            field=True,
            asset="v2",
            minute=121,
            operator="Minh",
        )
        role(client, "lead")
        send(
            client,
            c,
            "release",
            422,
            reference=hold["event_id"],
            recipient="Lan",
            due=due,
        )
        new = send(
            client,
            c,
            "release",
            reference=hold["event_id"],
            recipient="Lan",
            due=due,
            evidence="Đối chiếu xong",
        )
        role(client, "field")
        send(client, c, "receive", reference=new["event_id"])
        send(client, c, "isolate", field=True, asset="v2", minute=121)
        assert [e["asset"] for e in c["field"]] == ["v1", "v2"]
    finally:
        directory.reset(token)


def test_decline_returns_to_dispatcher(api, monkeypatch, tmp_path):
    client, c = approved(api, monkeypatch, tmp_path)
    role(client, "lead")
    issued = send(client, c, "assign", recipient="Lan", team="A", due=due)
    role(client, "field")
    send(client, c, "decline", reference=issued["event_id"], note="Đang bận ca khác")
    assert not c.get("dispatch")
    role(client, "lead")
    assert client.get("/api/work-items").json()["items"][0]["task"] == "assign"


def test_inactive_holder_and_pending_notes(api, monkeypatch, tmp_path):
    client, c = approved(api, monkeypatch, tmp_path)
    receive(client, c)
    shift = send(
        client,
        c,
        "transfer",
        recipient="Chi",
        due=due,
        completed="đã nhận",
        exception="ảnh chưa gửi",
        evidence="sổ ca",
    )
    role(client, "lead")
    token = directory.set({"Minh": "field"})
    try:
        assert any(
            i["task"] == "recall" for i in client.get("/api/work-items").json()["items"]
        )
        ref = shift["event_id"]
        send(client, c, "recall", 422, reference=ref)
        send(client, c, "recall", 409, reference=ref, evidence="Đối chiếu ảnh")
        send(
            client,
            c,
            "recall",
            reference=ref,
            evidence="Đối chiếu ảnh",
            recipient="Minh",
            due=due,
        )
        assert c["handoff"]["recipient"] == "Minh"
    finally:
        directory.reset(token)
