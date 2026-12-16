# ruff: noqa: F811 - api is injected by pytest
from datetime import UTC, datetime, timedelta

from backend.app.services import replay
from backend.app.services.operations import encode
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_vh_access import actor

PATH = "/api/investigations"


def intake(**changes):
    body = {
        "request_id": "req",
        "note": "Có tiếng nước chảy",
        "source": "resident",
        "occurred": datetime.now(UTC).isoformat(),
        "due": (datetime.now(UTC) + timedelta(hours=1)).isoformat(),
    }
    return {**body, **changes}


def test_manual_without_detector(api, monkeypatch):
    http, store = api
    monkeypatch.setattr(replay, "inputs", lambda *_: 1 / 0)
    with actor("engineer", "Lan"):
        data = intake()
        res = http.post(PATH, json=data).raise_for_status().json()
        assert res["state"] == "unlocated" and not res.get("pipe_id")
        assert http.post(PATH, json=data).json() == res
        assert http.post(PATH, json={**data, "note": "other"}).status_code == 409
        assert http.post(PATH, json={**data, "request_id": "repeat"}).status_code == 409
        key = res["id"]
        path = PATH + "/" + key
        second = (
            http.post(PATH, json=intake(request_id="new", related_id=key))
            .raise_for_status()
            .json()
        )
        assert second["revision"] == 2 and len(second["sources"]) == 2
        assert len(http.get(PATH).json()) == 1
        assert http.get("/api/work-items").json()["items"][0]["id"] == key
        assert not http.get("/api/cases").json()
        assert (
            http.post(
                path,
                json={
                    "request_id": "3",
                    "revision": 2,
                    "action": "follow_up",
                    "note": "Xem lại",
                },
            ).status_code
            == 422
        )
        op = {
            "request_id": "3",
            "revision": 2,
            "action": "follow_up",
            "note": "Gọi lại khách",
            "due": data["due"],
        }
        assert http.post(path, json=op).raise_for_status().json()["revision"] == 3
        assert http.post(path, json=op).json()["revision"] == 3
        assert http.post(path, json={**op, "request_id": "4"}).status_code == 409
        assert (
            http.post(
                path,
                json={
                    "request_id": "4",
                    "revision": 3,
                    "action": "dismiss",
                    "note": "?",
                },
            ).status_code
            == 422
        )
        assert (
            http.post(
                path,
                json={
                    "request_id": "4",
                    "revision": 3,
                    "action": "dismiss",
                    "note": "Khách xác nhận nhầm",
                },
            ).json()["state"]
            == "dismissed"
        )
        assert http.get("/api/work-items?bucket=done").json()["items"][0]["id"] == key
        reopened = http.post(
            path, json={**op, "request_id": "5", "revision": 4, "action": "reopen"}
        )
        assert reopened.raise_for_status().json()["state"] == "unlocated"
    with actor("engineer", "Khac"):
        assert http.get(path).status_code == 403
        assert http.get(PATH).json() == []
    with actor("field", "Tho"):
        assert http.get(path).status_code == 403
        assert http.post(PATH, json=data).status_code == 403
    with store.transaction(True) as db:
        db.execute(
            "UPDATE investigations SET payload=json_set(payload,'$.due','2020-01-01T00:00:00Z')"
        )
    with actor("lead", "Truong"):
        rows = http.get("/api/work-items").json()["items"]
        assert rows[0]["priority"] == "late" and rows[0]["person"] == "Lan"


def test_signal_intake(api, monkeypatch):
    http, store = api
    with store.transaction(True) as db:
        db.execute(
            "INSERT INTO operation_replays VALUES(?,?)",
            (
                "abc",
                encode(
                    {
                        "id": "abc",
                        "detected_at": 3600,
                        "status": "alert",
                        "created_at": datetime.now(UTC).isoformat(),
                        "score": 0.91,
                        "threshold": 0.9,
                        "model_version": "v1",
                        "versions": store.current_versions(),
                    }
                ),
            ),
        )
    with actor("engineer", "Lan"):
        data = intake(source="signal", alert_id="abc")
        first = http.post(PATH, json=data).raise_for_status().json()
        assert "p257" not in str(first)
        assert http.get("/api/replays/abc").json()["investigation_id"] == first["id"]
        assert len(http.get("/api/work-items").json()["items"]) == 1
        assert (
            http.post(
                PATH, json=intake(source="signal", request_id="other", alert_id="abc")
            ).status_code
            == 409
        )
        assert (
            http.post(
                "/api/alerts/abc/verification",
                json={
                    "operator": "Lan",
                    "note": "any",
                    "decision": "confirmed",
                    "pipe_id": "p123",
                },
            ).status_code
            == 409
        )
    monkeypatch.setenv("AQUATWIN_BLIND", "1")
    assert http.get("/api/examples").status_code == 403
