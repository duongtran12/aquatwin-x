"""Track an external referral. These records never send a message."""

import json
from typing import Literal

from fastapi import HTTPException
from pydantic import Field

from ..access import person, urgent_visible
from ..schemas.operations import Revision
from .operations import encode, now
from .work_audit import record


class FollowUp(Revision):
    action: Literal["ack", "resolve"]
    event_id: str = Field(min_length=1, max_length=80)
    evidence: str = Field(min_length=3, max_length=220)
    note: str = Field(min_length=3, max_length=500)
    case_id: str = Field(default="", max_length=80)


def get(db, key):
    row = db.execute(
        "SELECT payload FROM operation_urgent WHERE json_extract(payload,'$.id')=?",
        (key,),
    ).fetchone()
    if not row or not urgent_visible(item := json.loads(row[0])):
        raise HTTPException(403, "Tin ngoài phạm vi")
    item.setdefault("state", "forwarded")
    item.setdefault("revision", 1)
    item.setdefault("events", [])
    return item


def advance(store, key, body):
    with store.transaction(True) as db:
        item = get(db, key)
        data = body.model_dump(mode="json")
        actor = person.get() or item["operator"]
        for old in item["events"]:
            if old["event_id"] == body.event_id:
                if old["by"] != actor or any(old[k] != v for k, v in data.items()):
                    raise HTTPException(409, "Mã phản hồi đã dùng")
                return item
        if item["revision"] != body.revision or item["state"] != (
            "forwarded" if body.action == "ack" else "acknowledged"
        ):
            raise HTTPException(
                409, "Kiểm tra lại lượt và xác nhận tiếp nhận trước khi kết thúc."
            )
        if any(sum(c.isalnum() for c in s) < 3 for s in (body.evidence, body.note)):
            raise HTTPException(422, "Ghi căn cứ và phản hồi cụ thể")
        if body.case_id:
            store.get(db, body.case_id)
            item["case_id"] = body.case_id
        stamp = now()
        entry = {**data, "by": actor, "at": stamp}
        item["events"].append(entry)
        item.update(
            revision=body.revision + 1,
            updated_at=stamp,
            state="acknowledged" if body.action == "ack" else "resolved",
        )
        record(db, "urgent", key, item["revision"], body.action, entry)
        db.execute(
            "UPDATE operation_urgent SET payload=? WHERE request_id=?",
            (encode(item), item["request_id"]),
        )
        return item
