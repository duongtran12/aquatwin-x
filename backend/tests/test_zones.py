# ruff: noqa: F811
from datetime import UTC, datetime

from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_vh_access import actor
from simulation.ltown.config import MAINTENANCE


def test_preview_activation_and_freeze(api, tmp_path):
    from simulation.ltown.config import NETWORK, write

    write(
        tmp_path / f"{NETWORK}_valves.json",
        {
            "network": NETWORK,
            "valves": [
                {"valve_id": "V_p123_START", "link_id": "p123", "endpoint": "start"}
            ],
        },
    )
    client, store = api
    base = "/api/zones"
    with actor("engineer", "KS"):
        item = client.get(base).raise_for_status().json()["example"]
        bad = {**item, "nodes": ["n159", "bad-code", "n159"]}
        preview = client.post(base + "/preview", json=bad).json()
        assert preview["issues"] and "bad-code" in str(preview["issues"])
        assert (
            client.post(
                base + "/activate", json={"catalog": item, "expected": 0}
            ).status_code
            == 403
        )
    with actor("lead", "Lead"):
        checked = client.post(base + "/preview", json=item).json()
        assert not checked["issues"], checked["issues"]
        saved = (
            client.post(base + "/activate", json={"catalog": item, "expected": 0})
            .raise_for_status()
            .json()
        )
        assert saved["revision"] == 1 and saved["simulation_only"]
        assert (
            client.post(
                base + "/activate", json={"catalog": item, "expected": 0}
            ).status_code
            == 409
        )
    with actor("engineer", "KS"):
        c = (
            client.post("/api/cases", json={**MAINTENANCE, "request_id": "zone"})
            .raise_for_status()
            .json()
        )
        assert c["priority"] == item["priority"]
        with store.transaction(True) as db:
            c["options"] = [{"affected": ["n155", "n159", "n350"], "plan_id": "old"}]
            c.update(state="simulated", plan_id="old")
            store.save(db, c)
        view = client.get("/api/cases/" + c["id"]).json()["options"][0]["coverage"]
        assert view["connections"] == 1 and view["unmapped"] == ["n350"]
    with actor("lead", "Lead"):
        item["valves"][0]["state"] = "unknown"
        assert (
            client.post(
                base + "/activate", json={"catalog": item, "expected": 1}
            ).status_code
            == 200
        )
    with actor("engineer", "KS"):
        saved = client.get("/api/cases/" + c["id"]).json()
        assert saved["state"] == "draft" and not saved["plan_id"]
        assert saved["zone"]["revision"] == 2
        assert saved["revision"] > c["revision"]


def test_scope_and_missing(api):
    from backend.app.services.zones import coverage

    client, _store = api
    assert coverage(None, ["n1"])["connections"] is None
    with actor("field", "Lan"):
        assert client.get("/api/zones").status_code == 403
    with actor("lead", "Lead"):
        item = client.get("/api/zones").json()["example"]
        item["network_hash"] = "wrong"
        item["checked_at"] = datetime.now(UTC).isoformat()
        assert (
            client.post(
                "/api/zones/activate", json={"catalog": item, "expected": 0}
            ).status_code
            == 422
        )
