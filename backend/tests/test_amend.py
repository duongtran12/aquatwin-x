# ruff: noqa: F811
from uuid import uuid4

from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_reading_quality import restored
from backend.tests.test_shift import approved, receive, send
from backend.tests.test_vh_access import actor


def change(client, c, action, who="Lead", role="lead", expected=200, **values):
    body = {
        "revision": c["revision"],
        "action": action,
        "event_id": uuid4().hex,
        "reason": "Thay đổi lịch trực",
        "evidence": "Đã đối chiếu BB-07",
        **values,
    }
    with actor(role, who):
        r = client.post("/api/cases/" + c["id"] + "/changes", json=body)
        assert r.status_code == expected, r.text[:140]
        if expected == 200:
            c.clear()
            c.update(r.json())
    return body


def test_postpone_and_stale(api, monkeypatch, tmp_path):
    client, c = approved(api, monkeypatch, tmp_path)
    receive(client, c)
    change(client, c, "defer", situation="unstarted")
    assert (
        c["state"] == "draft"
        and not c.get("work")
        and c["superseded"][-1]["checksum"] == "frozen"
    )
    send(client, c, "isolate", 409, True, minute=120, asset="v1")


def test_active_cannot_cancel(api, monkeypatch, tmp_path):
    client, c = approved(api, monkeypatch, tmp_path)
    receive(client, c)
    send(client, c, "isolate", field=True, minute=120, asset="v1")
    change(client, c, "cancel", situation="unstarted")
    assert c["stop_review"] and c["work"]
    send(client, c, "repair", 409, True, minute=140)
    change(
        client,
        c,
        "reconciled",
        who="KS",
        role="engineer",
        situation="unstarted",
        expected=409,
    )
    change(client, c, "reconciled", who="KS", role="engineer", situation="restored")
    assert not c["work"] and c["state"] == "draft"


def test_unknown_holds(api, monkeypatch, tmp_path):
    client, c = approved(api, monkeypatch, tmp_path)
    change(client, c, "cancel")
    assert c["stop_review"] and c["work"]
    change(client, c, "reconciled", who="KS", role="engineer", situation="unstarted")
    assert c["state"] == "cancelled" and not c["work"]


def test_after_close_keeps_original(api, monkeypatch, tmp_path):
    client, c = restored(api, monkeypatch, tmp_path)
    read = send(
        client,
        c,
        "reading",
        field=True,
        asset="n1",
        minute=245,
        supplied=True,
        pressure_m=17,
    )
    send(client, c, "finish", field=True, minute=245)
    from backend.tests.test_shift import role

    role(client, "lead")
    send(client, c, "close", field=True, minute=246)
    old = c["revision"]
    change(
        client,
        c,
        "propose",
        role="engineer",
        who="KS",
        reading=read["event_id"],
        pressure_m=12,
        supplied=True,
    )
    change(client, c, "approve", who="KS", expected=403)
    change(client, c, "approve")
    assert (
        c["followup"]["source"] == old and c["amendments"][-1]["decision"] == "approve"
    )
    assert c["field"][-3]["pressure_m"] == 17
    assert c["state"] == "closed"
    change(client, c, "verify", role="engineer", who="KS")
    assert not c.get("followup")
