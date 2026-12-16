"""Rebuild the read-only presentation database separately from shift records."""

import argparse
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from backend.app.access import current
from backend.app.api import operations as api
from backend.app.dependencies import get_aquatwin_service
from backend.app.schemas.operations import CaseInput, Compare, Revision, Verification
from backend.app.services import field, replay, shift, workflow
from backend.app.services.history import RunHistoryStore
from backend.app.services.operations import Operations
from simulation.ltown.config import DATA, MAINTENANCE

EXAMPLES = DATA / "ltown-examples.db"


def finish(store, case):
    key = case["id"]
    for action, role in [("submit", "engineer"), ("approve", "lead")]:
        current.set(role)
        case = api.decision(
            key,
            workflow.Decision(
                revision=case["revision"],
                plan_id=case["plan_id"],
                operator=role,
                action=action,
                reason="Kiểm tra các điểm mất nước sau khi khôi phục",
            ),
            store,
        )
    work = case["work"]
    checksum = work["checksum"]
    case = api.coordinate_shift(
        key,
        shift.Coordination(
            revision=case["revision"],
            event_id="dispatch",
            operator="lead",
            note="Đội A kiểm tra",
            checksum=checksum,
            action="assign",
            recipient="Lan",
            team="A",
            due=datetime.now(timezone.utc) + timedelta(hours=1),
        ),
        store,
    )
    current.set("field")
    case = api.coordinate_shift(
        key,
        shift.Coordination(
            revision=case["revision"],
            event_id="receive",
            operator="Lan",
            note="Đã nhận",
            checksum=checksum,
            action="accept",
            reference="dispatch",
        ),
        store,
    )

    def record(action, minute, asset="", **details):
        nonlocal case
        case = api.observe(
            key,
            field.Observation(
                revision=case["revision"],
                event_id=f"{action}-{minute}-{asset}",
                checksum=checksum,
                operator="Lan" if action != "close" else "lead",
                minute=minute,
                asset=asset,
                note="Diễn tập L-Town",
                action=action,
                **details,
            ),
            store,
        )

    valve = work["actions"][0]["valve_id"]
    record("isolate", 120, valve)
    record("repair", 235)
    record("restore", 240, valve)
    for point in work["points"]:
        if point != "n350":
            record("reading", 241, point, supplied=True, pressure_m=20)
    record("reading", 242, "n350", supplied=True, pressure_m=12, owner="Lan")
    record("reading", 245, "n350", supplied=True, pressure_m=17)
    current.set("lead")
    record("close", 250)
    return case


def build(store):
    current.set("engineer")
    for name, standby in [("standard", []), ("bypass", ["V_p84_START", "V_p570_START"])]:
        case = api.create_case(CaseInput(**MAINTENANCE, standby=standby, request_id=name), store)
        key = case["id"]
        case = api.isolate(key, Revision(revision=case["revision"]), store)
        case = api.simulate(key, Revision(revision=case["revision"]), store)
        if standby:
            case = api.compare(key, Compare(revision=case["revision"]), store)
            case = api.compare(
                key,
                Compare(revision=case["revision"], opened=["V_p84_START"], manual=["V_p123_START"]),
                store,
            )
            assert case["rejected"][0]["path"][-4:] == ["n162", "p84", "n159", "p123"]
            assert case["options"][0]["score"] == [120, 0, 0, 1]
            assert any(
                o["open_links"] == ["p84"] and o["score"] == [0, 0, 0, 3] for o in case["options"]
            )
        else:
            assert case["options"][0]["score"] == [0, 0, 0, 2]
    alarm = replay.create(store, "exercise")
    for index in range(alarm["count"]):
        alarm = replay.advance(store, alarm["id"], index)
        if alarm["detected_at"] is not None:
            break
    case = api.verify(
        alarm["id"],
        Verification(
            decision="confirmed", proof={"kind":"receipt","reference":"DEMO-02","reporter":"L-Town",
            "observed_at":"2020-01-01T01:45:00+07:00","endpoints":["n350","n351"],"reviewed":True},
            operator="Kỹ sư",
            pipe_id="p257",
            note="Đã xác minh tại điểm rò mẫu",
        ),
        store,
    )
    key = case["id"]
    case = api.isolate(key, Revision(revision=case["revision"]), store)
    case = api.simulate(key, Revision(revision=case["revision"]), store)
    case = finish(store, case)
    assert len(case["work"]["points"]) == 6 and case["state"] == "closed"
    with store.transaction() as db:
        summary = workflow.summary_for(db, case)
        assert summary["replay"]["matched"]
        for seconds, count in [(6900, 747), (7200, 742), (14400, 747)]:
            frame = workflow.get_frame(db, case["plan_id"], "plan", seconds)
            assert frame["counts"]["ok"] == count and frame["counts"]["monitor"] == 35


def describe(store):
    with store.transaction() as db:
        cases = [json.loads(row[0]) for row in db.execute("SELECT payload FROM operation_cases")]
        if len(cases) != 3 or any(c["versions"] != store.current_versions() for c in cases):
            raise ValueError("Examples out of date. Run with --rebuild.")
        for c in cases:
            summary = workflow.summary_for(db, c)
            print(
                json.dumps(
                    dict(
                        case=c["id"],
                        pipe=c["pipe_id"],
                        revision=c["revision"],
                        options=[(o["plan_id"], o["score"]) for o in c["options"]],
                        runtime=summary["runtime"],
                        versions=c["versions"],
                    )
                )
            )


def prepare_examples(rebuild=False):
    service = get_aquatwin_service()
    if EXAMPLES.exists() and not rebuild:
        describe(Operations(RunHistoryStore(EXAMPLES), service))
        return
    with TemporaryDirectory(dir=DATA) as staging:
        target = Path(staging) / EXAMPLES.name
        store = Operations(RunHistoryStore(target), service)
        token = current.set("engineer")
        try:
            build(store)
            describe(store)
        finally:
            current.reset(token)
        target.replace(EXAMPLES)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--rebuild", action="store_true")
    prepare_examples(parser.parse_args().rebuild)
