"""Withdrawals keep the old order and a separate evidence trail."""

from typing import Literal

from fastapi import HTTPException
from pydantic import Field

from ..access import person, require_role
from ..schemas.operations import Revision
from .evidence import notify
from .field import require
from .measurement import status
from .operations import now
from .work_audit import record


class Change(Revision):
    event_id: str = Field(min_length=1, max_length=80)
    action: Literal[
        "cancel", "defer", "reconciled", "propose", "approve", "reject", "verify"
    ]
    situation: Literal["unknown", "started", "restored", "unstarted"] = "unknown"
    reason: str = Field(min_length=3, max_length=500)
    evidence: str = Field(min_length=3, max_length=500)
    reading: str = Field(default="", max_length=80)
    pressure_m: float | None = Field(default=None, ge=0, le=1000)
    supplied: bool | None = None


def retire(c, cancel):
    work = c.get("work")
    if work:
        c.setdefault("superseded", []).append(work)
    if c.get("dispatch"):
        c["last_dispatch"] = c.pop("dispatch")
    for k in (
        "stop_review",
        "hold",
        "handoff",
        "shift_holder",
        "notice_review",
        "extended_until",
        "notice_due",
        "search",
        "original_start",
        "needs_reconciliation",
    ):
        c.pop(k, None)
    c.setdefault("point_history", []).extend(c.pop("point_jobs", {}).values())
    c.update(
        state="cancelled" if cancel else "draft",
        work=None,
        progress=None,
        plan_id=None,
        isolation=None,
        rejected=[],
        options=[],
        open_links=[],
        withdrawn_through=c["revision"],
    )


def revise(c, b, entry):
    require(c["state"] == "closed", "Đính chính chỉ dùng sau chốt")
    pending = c.get("proposal")
    if b.action == "verify":
        require(c.get("followup"), "Không có việc kiểm tra")
        entry["checked"] = c.pop("followup")
        return
    if b.action == "propose":
        require(not pending and not c.get("followup"), "Còn việc đang chờ")
        require(entry["by"], "Cần tài khoản cá nhân để đính chính")
        if b.reading:
            event = next(
                (
                    e
                    for e in c["field"]
                    if e["event_id"] == b.reading
                    and e["action"] == "reading"
                    and e["checksum"] == c["work"]["checksum"]
                ),
                None,
            )
            require(
                event and b.pressure_m is not None and b.supplied is not None,
                "Chọn đúng lần đo và giá trị thay thế",
            )
            old = next(
                (
                    a["proposal"]
                    for a in reversed(c.get("amendments", []))
                    if a["decision"] == "approve"
                    and a["proposal"]["reading"] == b.reading
                ),
                event,
            )
            proposed = {**event, "pressure_m": b.pressure_m, "supplied": b.supplied}
            entry.update(
                asset=event["asset"],
                previous=old["pressure_m"],
                previous_supply=old["supplied"],
                changed=status(
                    c["work"],
                    {
                        **event,
                        "pressure_m": old["pressure_m"],
                        "supplied": old["supplied"],
                    },
                )
                != status(c["work"], proposed),
            )
        else:
            require(b.pressure_m is None and b.supplied is None, "Thiếu lần đo cần sửa")
        c["proposal"] = entry
        return
    require(pending, "Không còn đề nghị chờ duyệt")
    if not entry["by"] or entry["by"] == pending["by"]:
        raise HTTPException(403, "Cần người duyệt độc lập")
    c.pop("proposal")
    c.setdefault("amendments", []).append(
        {
            "proposal": pending,
            "decision": b.action,
            "review": entry,
            "version": c["revision"] + 1,
        }
    )
    if b.action == "approve" and pending.get("changed"):
        c["followup"] = {
            "source": pending["revision"],
            "revision": c["revision"] + 1,
            "asset": pending["asset"],
            "owner": pending["by"],
        }


def change(store, key, b):
    require_role(
        "engineer" if b.action in ("reconciled", "propose", "verify") else "lead"
    )
    data = b.model_dump()
    user = person.get()
    if any(sum(x.isalnum() for x in v) < 3 for v in (b.reason, b.evidence)):
        raise HTTPException(422, "Cần lý do và căn cứ cụ thể")
    with store.transaction(True) as db:
        c = store.get(db, key)
        events = c.setdefault("changes", [])
        for e in events:
            if e["event_id"] == b.event_id:
                require(
                    e["by"] == user and all(e[k] == v for k, v in data.items()),
                    "Mã đã dùng",
                )
                return c
        require(c["revision"] == b.revision, "Hồ sơ đã đổi. Tải lại để đối chiếu.")
        entry = {**data, "by": user, "at": now()}
        before = (c.get("dispatch") or {}).get("assignee_id")
        if b.action in ("cancel", "defer", "reconciled"):
            require(c["state"] not in ("closed", "cancelled"), "Hồ sơ đã khóa")
            work = c.get("work") or {}
            performed = any(
                e["checksum"] == work.get("checksum") for e in c.get("field", [])
            )
            entry.update(
                performed=performed, order=work.get("checksum"), plan=c.get("plan_id")
            )
            if b.action == "reconciled":
                prior = c.get("stop_review")
                require(
                    prior
                    and (
                        b.situation == "restored"
                        or (
                            b.situation == "unstarted"
                            and not performed
                            and prior["situation"] != "started"
                        )
                    ),
                    "Cần xác nhận đã khôi phục hoặc chưa thi công có căn cứ",
                )
                retire(c, prior["action"] == "cancel" and b.situation == "unstarted")
            else:
                require(not c.get("stop_review"), "Đang chờ đối chiếu")
                if (
                    performed
                    or b.situation != "unstarted"
                    or c.get("needs_reconciliation")
                    or c.get("hold")
                ):
                    c["stop_review"] = entry
                else:
                    retire(c, b.action == "cancel")
        else:
            revise(c, b, entry)
        events.append(entry)
        record(db, "case", key, c["revision"] + 1, b.action, entry)
        store.save(db, c)
        for target in ("lead", "engineer"):
            notify(db, c, target, "change", entry["at"])
        if before:
            if c.get("dispatch"):
                notify(db, c, "field", "change", entry["at"])
            else:
                from .evidence import revoke

                revoke(db, c, before, entry["at"])
        return c
