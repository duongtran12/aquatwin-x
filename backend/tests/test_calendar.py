# ruff: noqa: F811
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import HTTPException

from backend.app.access import unit
from backend.app.services.calendar import initialize
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_vh_access import actor
from simulation.ltown.config import MAINTENANCE


def draft(client, name, start=7200, end=14400, **kw):
    return (
        client.post(
            "/api/cases",
            json={
                **MAINTENANCE,
                "request_id": name,
                "planned_start": start,
                "planned_end": end,
                **kw,
            },
        )
        .raise_for_status()
        .json()
    )


def reserve(store, c, links=()):
    c.update(
        state="approved",
        work={"checksum": c["id"], "actions": []},
        open_links=list(links),
    )
    try:
        with store.transaction(True) as db:
            store.save(db, c)
    except HTTPException as e:
        return e.status_code
    return 200


def test_parallel_and_restart(api):
    client, store = api
    a = draft(client, "a")
    b = draft(client, "b")
    assert (
        client.get("/api/cases/" + a["id"]).json()["conflicts"][0]["case_id"] == b["id"]
    )
    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(lambda c: reserve(store, c), (a, b))) == [200, 409]
    with store.transaction() as db:
        initialize(db)
        assert (
            db.execute("select count(*) from asset_slots where reserved=1").fetchone()[
                0
            ]
            == 1
        )
    assert reserve(store, draft(client, "c", 14400, 18000)) == 200


def test_midnight_extension_and_shared_link(api):
    client, store = api
    a = draft(client, "a", origin="2026-12-17T21:00:00+07:00")
    b = draft(
        client,
        "b",
        start=3000,
        end=6600,
        origin="2026-12-18T00:00:00+07:00",
        pipe_id="p257",
    )
    assert reserve(store, a, ["p84"]) == 200
    assert reserve(store, b, ["p84"]) == 409
    c = draft(client, "c", start=3600, end=7200, origin="2026-12-18T00:00:00+07:00")
    assert reserve(store, c) == 200
    a.update(extended_until=300)
    with pytest.raises(HTTPException), store.transaction(True) as db:
        store.save(db, a)
    with store.transaction(True) as db:
        c.update(state="cancelled", work=None)
        store.save(db, c)
    assert reserve(store, a, ["p84"]) == 200


def test_redacted_conflict(api):
    client, store = api
    a = draft(client, "a")
    assert reserve(store, a) == 200
    token = unit.set("other")
    try:
        with actor("engineer", "other-user"):
            b = draft(client, "b")
            r = client.get("/api/cases/" + b["id"])
            assert r.json()["conflicts"][0]["reserved"]
            assert a["id"] not in r.text
    finally:
        unit.reset(token)
