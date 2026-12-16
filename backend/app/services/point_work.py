"""Delegate one reading without granting access to the whole order."""

import json
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import uuid4

from fastapi import HTTPException
from pydantic import AwareDatetime, Field

from backend.app.access import current, directory, person, require_role, same_unit
from backend.app.schemas.operations import Revision

from . import measurement
from .field import Observation, require
from .operations import now


class Reply(Revision):
    event_id: str = Field(min_length=1, max_length=80)
    action: Literal["accept", "decline", "reading", "recall", "hold", "release"]
    note: str = Field(default="", max_length=500)
    evidence: str = Field(default="", max_length=500)
    recipient: str = Field(default="", max_length=80)
    due: AwareDatetime | None = None
    minute: int | None = Field(default=None, ge=0, le=2880)
    pressure_m: float | None = Field(default=None, ge=0, le=1000)
    supplied: bool | None = None
    device: str = Field(default="", max_length=80)
    time_reason: str = Field(default="", max_length=500)


def valid(user, due):
    require(
        (directory.get() or {}).get(user) == "field",
        "Chọn nhân viên hiện trường đang hoạt động trong đội",
    )
    require(
        due and datetime.fromisoformat(due) > datetime.now(UTC),
        "Hạn xử lý phải sau hiện tại",
    )


def reading(case, entry):
    key = entry["asset"]
    jobs = case.setdefault("point_jobs", {})
    j = jobs.get(key)
    user = person.get()
    if not user:
        if entry["quality"] in ("low", "outage"):
            require(entry["owner"], "Cần người xử lý điểm chưa phục hồi")
        return
    if j and j["state"] != "done":
        require(
            j["holder"] == user and j["state"] == "accepted",
            "Chờ đúng người phụ trách xử lý điểm",
        )
    passed = entry["quality"] == "pass"
    if passed and (not j or j["state"] == "done"):
        return
    target = entry["owner"] or user
    if not j or j["state"] == "done":
        if j:
            case.setdefault("point_history", []).append(j)
        j = jobs[key] = {
            "id": uuid4().hex,
            "asset": key,
            "created_at": now(),
            "revision": 0,
            "holder": user,
            "events": [],
            "checksum": entry["checksum"],
            "source": entry["event_id"],
        }
    due = (
        entry.get("point_due")
        or j.get("due")
        or (datetime.now(UTC) + timedelta(minutes=30)).isoformat()
    )
    if not passed and (target != user or entry.get("point_due")):
        valid(target, due)
    j.update(
        state="done" if passed else "assigned" if target != user else "accepted",
        recipient=target,
        due=due,
        revision=j["revision"] + 1,
        updated_at=now(),
        latest=entry["event_id"],
        pressure_m=entry["pressure_m"],
        supplied=entry["supplied"],
        minute=entry["minute"],
    )
    j["events"].append(
        {
            "action": "reading",
            "operator": user,
            "at": now(),
            "reading": entry["event_id"],
            "recipient": target,
            "due": due,
        }
    )


def allowed(c, j):
    return same_unit(c) and (
        current.get() in ("lead", "local")
        or (current.get() == "field" and person.get() in (j["holder"], j["recipient"]))
    )


def lookup(db, key):
    row = db.execute(
        """SELECT c.payload FROM operation_cases c,json_each(c.payload,'$.point_jobs') j
        WHERE json_extract(j.value,'$.id')=?""",
        (key,),
    ).fetchone()
    if row:
        c = json.loads(row[0])
        j = next(x for x in c["point_jobs"].values() if x["id"] == key)
        if allowed(c, j):
            return c, j
    raise HTTPException(403, "Việc đã chuyển hoặc ngoài phạm vi")


def detail(c, j):
    return dict(
        j,
        origin=c.get("origin"),
        last=c["progress"]["last"],
        rule=measurement.policy(c["work"], j["asset"]),
        locked=bool(c.get("hold") or c.get("handoff")),
        mine=person.get() == j["recipient"],
    )


def reply(store, key, body):
    from .field import apply_event

    with store.transaction(True) as db:
        c, j = lookup(db, key)
        user = person.get()
        data = body.model_dump(mode="json")
        action = body.action
        manager = action in ("recall", "hold", "release")
        require_role("lead" if manager else "field")
        for e in j["events"]:
            if e.get("request", {}).get("event_id") == body.event_id:
                require(e["operator"] == user and e["request"] == data, "Mã đã dùng")
                return detail(c, j)
        store.check(c, c["revision"], workflow=True)
        require(
            j["revision"] == body.revision
            and c["state"] == "active"
            and j["state"] != "done",
            "Việc đã đổi. Mở lại để đối chiếu.",
        )
        if not manager:
            require(user == j["recipient"], "Không phải người nhận")
        before = j["recipient"]
        if action == "reading":
            require(
                j["state"] == "accepted" and body.minute is not None,
                "Nhận việc và ghi giờ đo",
            )
            args = {
                k: data[k]
                for k in (
                    "action",
                    "minute",
                    "pressure_m",
                    "device",
                    "supplied",
                    "time_reason",
                    "event_id",
                )
            }
            event = Observation(
                **args,
                asset=j["asset"],
                revision=c["revision"],
                operator=user,
                checksum=j["checksum"],
                note=body.note or "Đo lại",
                owner=user,
            )
            require(
                not any(e["event_id"] == event.event_id for e in c["field"]),
                "Mã đã sử dụng",
            )
            apply_event(store, db, c, event, save=False)
        elif action == "accept":
            require(j["state"] == "assigned", "Không có lượt chờ")
            j.update(state="accepted", holder=user)
        else:
            require(len(body.note.strip()) >= 3, "Ghi lý do")
            if action == "hold":
                require(j["state"] == "accepted", "Chỉ tạm giữ việc đang làm")
                j.update(state="hold")
            elif action == "decline":
                require(j["state"] == "assigned", "Chỉ từ chối khi chưa nhận")
                j.update(state="accepted", recipient=j["holder"])
            else:
                require(
                    j["state"] == ("hold" if action == "release" else "assigned")
                    and len(body.evidence.strip()) >= 3,
                    "Kiểm tra lượt và đối chiếu bằng chứng",
                )
                target = body.recipient or j["holder"]
                valid(target, data["due"])
                j.update(
                    recipient=target,
                    due=data["due"],
                    state="accepted" if target == j["holder"] else "assigned",
                )
        j["events"].append(
            {
                "request": data,
                "action": action,
                "operator": user,
                "previous": before,
                "at": now(),
            }
        )
        if action != "reading":
            j["revision"] += 1
            j["updated_at"] = now()
        from .field import progress

        c["progress"] = progress(c)
        from .work_audit import record

        record(db, "point", key, j["revision"], action, data)
        store.save(db, c)
        return detail(c, j)


def pending(c):
    for j in c.get("point_jobs", {}).values():
        if allowed(c, j) and j["state"] != "done":
            yield j


def messages(store):
    if not person.get() or current.get() not in ("field", "lead"):
        return []
    with store.transaction() as db:
        out = []
        for (row,) in db.execute(
            "SELECT payload FROM operation_cases WHERE json_extract(payload,'$.state')='active' AND json_type(payload,'$.point_jobs') IS NOT NULL"
        ):
            for j in pending(json.loads(row)):
                if person.get() != j["recipient"] and not (
                    current.get() == "lead"
                    and (
                        j["state"] == "hold"
                        or datetime.fromisoformat(j["due"]) < datetime.now(UTC)
                    )
                ):
                    continue
                key = "point-" + j["id"] + "-" + str(j["revision"])
                seen = db.execute(
                    "SELECT seen FROM receipts WHERE message=? AND username=?",
                    (key, person.get()),
                ).fetchone()
                out.append(
                    {
                        "id": key,
                        "point_id": j["id"],
                        "role": current.get(),
                        "task": "point_" + j["state"],
                        "pipe": j["asset"],
                        "created": j["updated_at"],
                        "seen": seen[0] if seen else None,
                    }
                )
        return out


def mark(store, message):
    with store.transaction(True) as db:
        _, j = lookup(db, message.split("-")[1])
        require(
            message == "point-" + j["id"] + "-" + str(j["revision"]),
            "Thông báo đã thay đổi",
        )
        db.execute(
            "INSERT OR IGNORE INTO receipts VALUES(?,?,?)",
            (message, person.get(), now()),
        )
        return {"read": True}
