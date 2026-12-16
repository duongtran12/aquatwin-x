# ruff: noqa: F811 - api is injected by pytest
"""Check the same HTTP routes used by the pilot with explicit identities."""

from contextlib import contextmanager
from datetime import UTC, datetime

import pytest

from backend.app.access import person, pilot_role
from backend.tests.test_operations import api  # noqa: F401 - pytest fixture
from simulation.ltown.config import MAINTENANCE


@contextmanager
def actor(role, name):
    a = person.set(name)
    b = pilot_role.set(role)
    try:
        yield
    finally:
        pilot_role.reset(b)
        person.reset(a)


def test_urgent_hidden_before_search_pagination_and_counts(api):
    client, _ = api
    payload = {
        "request_id": "u1",
        "source": "phone",
        "recipient": "to-02",
        "operator": "forged",
        "note": "private-N350",
        "occurred": datetime.now(UTC).isoformat(),
    }
    with actor("engineer", "maker"):
        event = client.post("/api/emergencies", json=payload).raise_for_status().json()
        assert event["operator"] == "maker"
        assert client.post("/api/emergencies", json=payload).json()["id"] == event["id"]
    for role, name in [
        ("field", "to-02"),
        ("viewer", "reader"),
        ("admin", "admin"),
        ("engineer", "colleague"),
        ("engineer", "maker"),
        ("lead", "supervisor"),
    ]:
        allowed = name in {"maker", "supervisor"}
        with actor(role, name):
            responses = [
                client.get(
                    "/api/work-items",
                    params={
                        "kind": "emergency",
                        "bucket": tab,
                        "query": event["id"],
                        "limit": 1,
                    },
                ).raise_for_status()
                for tab in ("done", "waiting", "mine")
            ]
            assert any("private-N350" in r.text for r in responses) == allowed
            assert all(
                sum(r.json()["counts"].values()) == int(allowed) for r in responses
            )


@pytest.mark.parametrize("role", ["admin", "viewer", "field"])
def test_no_indirect_case_access(api, role):
    client, _ = api
    body = dict(MAINTENANCE, request_id="A")
    with actor("engineer", "maker"):
        case = client.post("/api/cases", json=body).raise_for_status().json()
    key = case["id"]
    with actor(role, "b"):
        assert not client.get("/api/cases").raise_for_status().json()
        for suffix in ["", "/photos", "/report?revision=1", "/documents/work"]:
            assert client.get("/api/cases/" + key + suffix).status_code == 403
        assert (
            client.post(
                "/api/assistant/query",
                json={
                    "mode": "case",
                    "question": "Thông tin ca",
                    "case_id": key,
                    "revision": 1,
                },
            ).status_code
            == 403
        )
        assert key not in client.get("/api/insights?source=exercise").text
