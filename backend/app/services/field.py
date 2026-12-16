"""Field observations stay separate from hydraulic forecasts."""
from typing import Literal
from fastapi import HTTPException
from pydantic import Field, AwareDatetime

from backend.app.schemas.operations import Revision
from .operations import now
from . import measurement


class Observation(Revision):
    event_id: str = Field(min_length=1, max_length=80)
    checksum: str
    action: Literal["isolate", "stuck", "extend", "repair", "restore", "reading", "replan", "close", "recheck", "finish"]
    operator: str = Field(min_length=1, max_length=80)
    minute: int = Field(ge=0, le=2880)
    note: str = Field(default="", max_length=500)
    asset: str = ""
    pressure_m: float | None = Field(default=None, ge=0, le=1000)
    supplied: bool | None = None
    point_due: AwareDatetime | None = None
    device: str = Field(default="",max_length=80)
    corrects: str = Field(default="",max_length=80)
    time_reason: str = Field(default="",max_length=500)
    owner: str = Field(default="", max_length=80)
    expected_end: int | None = Field(default=None, ge=1, le=2880)


def require(condition, message):
    if not condition:
        raise HTTPException(409, message)


def progress(case):
    work = case["work"]
    events = [e for e in case.get("field", []) if e["checksum"] == work["checksum"]]
    valves = {a["valve_id"] for a in work["actions"]}
    moved = {e["asset"] for e in events if e["action"] == "isolate"}
    restored = {e["asset"] for e in events if e["action"] == "restore"}
    readings = {e["asset"]: e for e in events if e["action"] == "reading"}
    for i,e in enumerate(events):
        if e["action"]=="recheck" and not any(n["asset"]==e["asset"] and n["action"]=="reading" for n in events[i+1:]):
            readings.pop(e["asset"],None)
    pending = {}
    for node in work["points"]:
        reading = readings.get(node)
        if not reading or measurement.status(work,reading)!="pass":
            pending[node] = (case.get("point_jobs",{}).get(node) or {}).get("holder") or (reading["owner"] if reading else "")
    return dict(isolate=sorted(valves-moved), restore=sorted(moved-restored), pending=pending,
                repaired=any(e["action"]=="repair" for e in events),
                stuck=any(e["action"]=="stuck" for e in events),
                effective={n:e["event_id"] for n,e in readings.items()},
                last=max((e["minute"] for e in events),default=0))


def record(store, key, body):
    with store.transaction(True) as db:
        case = store.get(db, key)
        return apply_event(store,db,case,body)


def apply_event(store,db,case,body,save=True):
    entry = body.model_dump(mode="json")
    for event in case.get("field", []):
        if event["event_id"] == body.event_id:
            require(all(event.get(k, None if k=="point_due" else "") == v for k,v in entry.items()), "Trùng mã ghi nhận")
            return case
    store.check(case, body.revision, workflow=True)
    work = case.get("work")
    require(work and body.checksum == work["checksum"] and case["state"] in ("approved","active"),
            "Cần bản đã duyệt còn hiệu lực")
    assignment = case.get("dispatch") or {}
    require(assignment.get("accepted") and assignment["checksum"] == work["checksum"],
            "Đội hiện trường chưa nhận đúng bản duyệt")
    state = progress(case)
    op, asset = body.action, body.asset
    if op not in ("reading","finish") and not body.note.strip():
        raise HTTPException(422,"Cần ghi nội dung hoặc lý do")
    require(op=="reading" or body.minute >= state["last"], "Thời gian trước ghi nhận gần nhất")
    require(not state["stuck"] or op=="replan", "Van kẹt, cần lập lại phương án")
    if op in ("isolate", "restore", "stuck"):
        allowed = state["restore"] if state["repaired"] else state["isolate"]
        require(asset in allowed, "Sai van hoặc đã ghi nhận")
        if op != "stuck":
            require(state["repaired"] == (op=="restore"), "Sai giai đoạn")
            action = next(a for a in work["actions"] if a["valve_id"] == asset)
            entry["actual_status"] = action["status" if op == "isolate" else "before"]
    elif op == "extend":
        last_end = max([work["end"]//60] + [e["expected_end"] for e in case.get("field", [])
                       if e["checksum"] == body.checksum and e["action"] == "extend"])
        case["notice_due"] = True
        case["extended_until"] = body.expected_end
        require(not state["repaired"] and body.expected_end and body.expected_end>max(body.minute,last_end),
                "Cần giờ hoàn tất muộn hơn")
    elif op == "repair":
        require(not state["isolate"] and not state["repaired"], "Kiểm tra cô lập trước khi ghi sửa xong")
    elif op=="recheck":
        require(state["repaired"] and not state["restore"] and not state["pending"] and asset in work["points"], "Chọn điểm cần đo lại khi chờ nghiệm thu")
    elif op in ("reading","close","finish"):
        require(state["repaired"] and not state["restore"], "Cần xác nhận khôi phục van")
        if op == "reading":
            require(asset in work["points"] and body.pressure_m is not None and body.supplied is not None,
                    "Thiếu điểm đo, áp lực hoặc trạng thái cấp")
            measurement.check(case,entry)
            if entry["quality"]!="pass" and not body.note.strip():
                raise HTTPException(422,"Ghi lý do khi số đo chưa đạt")
            from .point_work import reading
            reading(case,entry)
        else:
            from .completion import check
            blocks=check(db,case)
            if op=="finish":
                require(body.operator==assignment["recipient"],"Chỉ người nhận phiếu báo gửi đủ")
                require(any(b["code"]=="finish" for b in blocks),"Tổ đã xác nhận")
                blocks=[b for b in blocks if b["code"] not in ("finish","notice")]
            if blocks:
                raise HTTPException(409,"Chưa đủ căn cứ. Mở mục Điều kiện chốt ca để kiểm tra lại.")
    case.setdefault("field", []).append(dict(entry, at=now()))
    case.update(state="closed" if op=="close" else "active", progress=progress(case))
    if op == "replan":
        require(not any(j["state"]!="done" for j in case.get("point_jobs",{}).values()),"Cần giải quyết các điểm còn giao")
        case.setdefault("point_history",[]).extend(case.pop("point_jobs",{}).values())
        case.setdefault("superseded", []).append(work)
        case["needs_reconciliation"] = bool(state["restore"] or state["stuck"])
        case["last_dispatch"] = case.pop("dispatch")
        for name in ("extended_until", "notice_review", "notice_due", "shift_holder"):
            case.pop(name, None)
        for e in case["field"]:
            if e["checksum"]==body.checksum and e["action"]=="stuck" and e["asset"] not in case["unavailable"]:
                case["unavailable"].append(e["asset"])
        case.update(state="draft", work=None, progress=None, plan_id=None, options=[], rejected=[], isolation=None)
        case.pop("original_start", None)
        case.pop("search", None)
    return store.save(db, case) if save else case
