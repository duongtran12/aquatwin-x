"""Transitions under the same BEGIN IMMEDIATE and revision check as normal handoffs."""

from datetime import UTC, datetime

from fastapi import HTTPException

from ..access import directory
from .field import require


def detailed(text):
    return sum(c.isalnum() for c in text) >= 3


def transition(case, body, entry, owner, task):
    action = body.action
    pending = case.get("handoff")
    dispatch = case.get("dispatch") or {}
    hold = case.get("hold")
    if not detailed(body.note):
        raise HTTPException(422, "Ghi lý do cụ thể")
    if action == "decline":
        target = pending or dispatch
        require(pending or task == "accept", "Không còn lượt chờ")
        require(
            target.get("event_id") == body.reference
            and body.operator == target["recipient"],
            "Sai người hoặc lượt",
        )
        case.pop("handoff" if pending else "dispatch")
        return
    if action == "hold":
        require(
            not pending
            and not hold
            and owner == "field"
            and dispatch.get("accepted")
            and dispatch["event_id"] == body.reference,
            "Chỉ tạm giữ việc đã nhận đang thực hiện",
        )
        case["hold"] = dict(entry, previous=dispatch["recipient"])
        return
    prior = pending if action == "recall" else hold
    require(
        prior and prior["event_id"] == body.reference,
        "Lượt bàn giao hoặc tạm giữ đã đổi",
    )
    if not detailed(body.evidence):
        raise HTTPException(422, "Cần đối chiếu việc đã làm và bằng chứng còn chờ gửi")
    if action == "release":
        owner = "field"
    holder = dispatch.get("recipient") if owner == "field" else prior.get("operator")
    entry.update(
        supersedes=body.reference,
        previous=prior.get("recipient") or prior.get("previous"),
    )
    case.pop("handoff" if pending else "hold")
    members = directory.get()
    if not body.recipient or holder == body.recipient:
        require(
            members is None or members.get(holder) == owner,
            "Người giữ việc đã khóa. Chọn người thay thế.",
        )
        return
    if (
        not body.due
        or body.due <= datetime.now(UTC)
        or body.recipient == entry["previous"]
        and action == "recall"
    ):
        raise HTTPException(422, "Chọn người thay thế khác và hạn nhận trong tương lai")
    if members is not None:
        require(
            members.get(body.recipient) == owner, "Người nhận không còn thuộc vai này"
        )
        entry["assignee_id"] = body.recipient
    case["handoff"] = dict(
        entry,
        role=owner,
        completed=prior.get("completed")
        or ", ".join(
            e["action"] + " " + e.get("asset", "") for e in case.get("field", [])
        )[-500:]
        or "—",
    )
