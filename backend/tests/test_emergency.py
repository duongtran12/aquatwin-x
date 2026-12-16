# ruff: noqa: F811
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from backend.app.access import unit
from backend.app.api.operations import slots
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_vh_access import actor


def test_referral_needs_evidence_and_outcome(api, monkeypatch):
    client, _ = api
    monkeypatch.setenv("AQUATWIN_BLIND", "1")
    now = datetime.now(UTC)
    payload = {
        "request_id": "test",
        "recipient": "External team",
        "operator": "x",
        "source": "Phone",
        "occurred": now.isoformat(),
        "note": "private-n350",
        "reference": "Call #7",
        "due": (now + timedelta(minutes=10)).isoformat(),
    }
    with actor("engineer", "Lan"), slots, slots:
        ref = client.post("/api/emergencies", json=payload).raise_for_status().json()
        url = "/api/emergencies/" + ref["id"]
        assert (
            client.get("/api/work-items?kind=emergency").json()["items"][0]["task"]
            == "forwarded"
        )
        assert not client.get("/api/work-items?kind=emergency&bucket=done").json()[
            "items"
        ]
        ack = {
            "revision": 1,
            "event_id": uuid4().hex,
            "action": "ack",
            "evidence": "Receipt #7",
            "note": "Đội B xác nhận",
        }
        assert client.post(url, json={**ack, "action": "resolve"}).status_code == 409
        assert client.post(url, json={**ack, "evidence": "?"}).status_code == 422
        assert (
            client.post(url, json=ack).raise_for_status().json()["state"]
            == "acknowledged"
        )
        assert client.post(url, json=ack).json()["revision"] == 2
    for name in ("Chi", "Bao"):
        with actor("engineer", name):
            assert client.get(url).status_code == 403
            assert client.post(url, json=ack).status_code == 403
    with actor("lead", "Lead"):
        token = unit.set("other")
        try:
            assert client.get(url).status_code == 403
        finally:
            unit.reset(token)
        finish = {
            **ack,
            "revision": 2,
            "event_id": uuid4().hex,
            "action": "resolve",
            "note": "Kết thúc có đối chiếu",
        }
        done = client.post(url, json=finish).raise_for_status().json()
        assert done["state"] == "resolved" and done["events"][-1]["by"] == "Lead"
        assert (
            client.get("/api/work-items?kind=emergency&bucket=done").json()["counts"][
                "done"
            ]
            == 1
        )
