# ruff: noqa: F811
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from backend.app.access import directory
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_reading_quality import restored
from backend.tests.test_shift import due, send
from backend.tests.test_vh_access import actor


def test_personal_followup(api, monkeypatch, tmp_path):
    client, c = restored(api, monkeypatch, tmp_path, ["n347", "n350"])
    token = directory.set(
        {"Lan": "field", "Chi": "field", "An": "field", "Lead": "lead"}
    )
    try:
        c["dispatch"]["assignee_id"] = "Lan"
        with api[1].transaction(True) as db:
            api[1].save(db, c)
        parent = "/api/cases/" + c["id"]
        with actor("field", "Lan"):
            data = {"asset": "n347", "minute": 242, "pressure_m": 12, "supplied": True}
            send(client, c, "reading", 409, True, owner="nobody", **data)
            send(
                client,
                c,
                "reading",
                409,
                True,
                owner="Chi",
                point_due=(datetime.now(UTC) - timedelta(minutes=1)).isoformat(),
                **data,
            )
            send(client, c, "reading", field=True, owner="Chi", point_due=due, **data)
            send(
                client,
                c,
                "reading",
                field=True,
                asset="n350",
                minute=243,
                pressure_m=13,
                supplied=True,
            )
        job = c["point_jobs"]["n347"]
        url = "/api/point-jobs/" + job["id"]
        with actor("field", "An"):
            assert client.get(url).status_code == 403
        with actor("field", "Chi"):
            assert client.get(parent).status_code == 403
            assert any(
                i.get("point_id") == job["id"] for i in client.get("/api/inbox").json()
            )
            assert any(
                i["id"] == job["id"]
                for i in client.get("/api/work-items").json()["items"]
            )
            assert "work" not in client.get(url).json()
            event = {"event_id": uuid4().hex, "revision": 1, "action": "accept"}
            assert (
                client.post(url, json=event).raise_for_status().json()["state"]
                == "accepted"
            )
            assert client.post(url, json=event).status_code == 200
            assert (
                client.post(url, json=dict(event, event_id=uuid4().hex)).status_code
                == 409
            )
            event = {
                "event_id": uuid4().hex,
                "revision": 2,
                "action": "reading",
                "pressure_m": 17,
                "minute": 245,
                "supplied": True,
            }
            assert (
                client.post(url, json=event).raise_for_status().json()["state"]
                == "done"
            )
            assert client.post(url, json=event).status_code == 200
        with actor("field", "Lan"):
            updated = client.get(parent).json()
            assert list(updated["progress"]["pending"]) == ["n350"]
            assert updated["field"][-1]["operator"] == "Chi"
            assert updated["point_jobs"]["n350"]["holder"] == "Lan"
    finally:
        directory.reset(token)


def test_lead_intervenes_after_accept(api, monkeypatch, tmp_path):
    client, c = restored(api, monkeypatch, tmp_path)
    token = directory.set({"Lan": "field", "Chi": "field", "Lead": "lead"})
    try:
        c["dispatch"]["assignee_id"] = "Lan"
        with api[1].transaction(True) as db:
            api[1].save(db, c)
        with actor("field", "Lan"):
            send(
                client,
                c,
                "reading",
                field=True,
                asset="n1",
                minute=243,
                pressure_m=12,
                supplied=True,
                owner="Chi",
                point_due=due,
            )
        url = "/api/point-jobs/" + c["point_jobs"]["n1"]["id"]

        def reply(action, rev, **kw):
            return client.post(
                url, json=dict(event_id=uuid4().hex, revision=rev, action=action, **kw)
            )

        with actor("field", "Chi"):
            assert reply("accept", 1).status_code == 200
            assert reply("hold", 2, note="thử sai quyền").status_code == 403
        with actor("lead", "Lead"):
            assert reply("hold", 2, note="Mất liên hệ").status_code == 200
            assert (
                reply(
                    "release", 3, note="Kiểm tra", recipient="Lan", due=due
                ).status_code
                == 409
            )
            assert (
                reply(
                    "release",
                    3,
                    note="Kiểm tra",
                    recipient="Lan",
                    due=due,
                    evidence="Đã nhận sổ",
                ).status_code
                == 200
            )
        with actor("field", "Lan"):
            assert reply("accept", 4).json()["holder"] == "Lan"
        with actor("field", "Chi"):
            assert client.get(url).status_code == 403
    finally:
        directory.reset(token)
