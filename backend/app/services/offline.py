"""Replay a field measurement only when its assignment and point are unchanged."""

import json
from hashlib import sha256

from fastapi import HTTPException
from pydantic import Field

from ..access import person, require_role
from ..schemas.operations import Revision
from .field import Observation, apply_event, require


class Pending(Revision):
    event_id: str = Field(min_length=1, max_length=80)
    checksum: str
    grant: str
    basis: str | None
    asset: str
    minute: int = Field(ge=0, le=2880)
    pressure_m: float = Field(ge=0, le=1000)
    supplied: bool
    device: str = Field(min_length=1, max_length=80)
    note: str = Field("", max_length=500)
    time_reason: str = Field("", max_length=500)


def allowed(case, user, body):
    work = case.get("work") or {}
    assignment = case.get("dispatch") or {}
    require(
        work.get("checksum") == body.checksum and case["state"] == "active",
        "Phiếu đã dừng hoặc thay thế. Đối chiếu cả gói.",
    )
    grant = next(
        (
            e["event_id"]
            for e in reversed(case.get("coordination", []))
            if e["action"] in ("receive", "accept")
        ),
        None,
    )
    if (
        not user
        or assignment.get("assignee_id") != user
        or not assignment.get("accepted")
        or grant != body.grant
    ):
        raise HTTPException(403, "Lượt giao đã thay đổi")
    require(
        not any(
            case.get(k)
            for k in ("handoff", "hold", "stop_review", "needs_reconciliation")
        ),
        "Ca đang đối chiếu",
    )
    require(
        case["progress"]["repaired"]
        and not case["progress"]["restore"]
        and body.asset in work["points"],
        "Điểm đo không thuộc lượt này",
    )


def submit(store, key, body):
    require_role("field")
    user = person.get()
    with store.transaction(True) as db:
        case = store.get(db, key)
        allowed(case, user, body)
        store.check(case, case["revision"], workflow=True)
        fingerprint = sha256(body.model_dump_json().encode()).hexdigest()
        for e in case.get("field", []):
            if e["event_id"] == body.event_id:
                require(
                    e["operator"] == user and e.get("offline") == fingerprint,
                    "Trùng mã ghi nhận",
                )
                return {"event": body.event_id, "duplicate": True}
        row = db.execute(
            "SELECT snapshot FROM operation_events WHERE case_id=? AND revision=?",
            (key, body.revision),
        ).fetchone()
        require(
            row and body.revision <= case["revision"], "Không có bản gốc để đối chiếu"
        )
        base = json.loads(row[0])
        allowed(base, user, body)
        require(
            base["versions"] == case["versions"]
            and base.get("zone") == case.get("zone"),
            "Mạng đã thay đổi",
        )
        require(
            not any(
                e["action"] in ("transfer", "release", "hold", "recall")
                for e in case["coordination"][len(base["coordination"]) :]
            ),
            "Ca đã tạm dừng hoặc đổi người. Tải lại phiếu.",
        )
        point = body.asset
        old = base["progress"]["effective"].get(point)
        new = case["progress"]["effective"].get(point)
        later = [e for e in case["field"][len(base["field"]) :] if e["asset"] == point]
        chained = bool(
            later
            and later[-1].get("offline")
            and later[-1]["operator"] == user
            and later[-1]["event_id"] == body.basis
        )
        if new != body.basis or (
            not chained
            and (
                old != new
                or later
                or base.get("point_jobs", {}).get(point)
                != case.get("point_jobs", {}).get(point)
            )
        ):
            latest = next(
                (e for e in reversed(case["field"]) if e["asset"] == point), {}
            )
            raise HTTPException(
                409,
                {
                    "message": "Điểm đã đổi. Giữ bản trên máy và đối chiếu trước khi đo lại.",
                    "server": {
                        k: latest.get(k)
                        for k in (
                            "action",
                            "operator",
                            "minute",
                            "pressure_m",
                            "instrument",
                            "at",
                        )
                    },
                },
            )
        data = body.model_dump(exclude={"basis", "grant", "revision"})
        reading = Observation(
            **data, revision=case["revision"], action="reading", operator=user
        )
        apply_event(store, db, case, reading, save=False)
        case["field"][-1].update(offline=fingerprint, base_revision=body.revision)
        store.save(db, case)
        return {"event": body.event_id, "duplicate": False}
