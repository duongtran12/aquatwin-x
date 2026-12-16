"""Versioned rehearsal decisions and immutable handover records."""
import json
import zlib
from datetime import datetime, timedelta
from typing import Literal

from fastapi import HTTPException
from pydantic import Field

from backend.app.schemas.operations import Choice
from backend.app.services.operations import now
from simulation.ltown.config import digest


class Decision(Choice):
    action: Literal["submit", "approve", "return"]
    operator: str = Field(min_length=1, max_length=80)
    reason: str = Field(min_length=1, max_length=500)


def summary_for(db, case):
    row = db.execute("SELECT result_json FROM run_history WHERE run_id=? AND run_type='operation'",
                     (case["plan_id"],)).fetchone()
    if not row:
        raise HTTPException(409, "Thiếu kết quả WNTR")
    summary = json.loads(row[0])
    if summary["case_id"] != case["id"] or summary["versions"] != case["versions"]:
        raise HTTPException(409, "Sai phiên bản kết quả")
    return summary


def get_frame(db, plan, phase, seconds):
    row = db.execute("SELECT frame FROM operation_frames WHERE run_id=? AND phase=? AND seconds=?",
                     (plan, phase, seconds)).fetchone()
    if not row:
        raise HTTPException(409, "Thiếu mốc mô phỏng")
    return json.loads(zlib.decompress(row[0]))


def handover(db, case, summary):
    geometry = get_frame(db, case["plan_id"], "geometry", 0)
    pipe = next(p for p in geometry["links"] if p["id"] == case["pipe_id"])
    required = sorted(set([pipe["source"], pipe["target"], *case.get("priority", []),
                           *summary["intervals"]]))
    # No invented neighbourhoods. Group network nodes by identical service intervals.
    affected = {}
    for node, periods in summary["intervals"].items():
        for p in periods:
            affected.setdefault((p["start"], p["end"], p["status"]), []).append(node)
    groups = [dict(start=s, end=e, status=status, nodes=nodes)
              for (s, e, status), nodes in sorted(affected.items())]
    payload = dict(plan_id=case["plan_id"], revision=case["revision"], versions=case["versions"],
                   actions=summary["actions"], points=required, groups=groups,
                   start=case["planned_start"], end=case["planned_end"], required_m=summary["required_m"])
    from .measurement import policy
    payload["photo_policy"]="repair_after" if case["type"]=="leak" else "optional"
    payload["point_rules"]={p:policy(payload,p) for p in required}
    return dict(**payload, checksum=digest(payload))


def decide(store, key, body):
    with store.transaction(True) as db:
        case = store.get(db, key)
        if any(entry["request"] == body.model_dump() for entry in case.get("decisions", [])):
            return case
        store.check(case, body.revision, workflow=True)
        if case["type"]=="leak" and body.action!="return" and not (case.get("proof") or {}).get("reviewed"):
            raise HTTPException(409,"Rà soát nguồn xác minh và giả định trước khi duyệt")
        expected = "simulated" if body.action == "submit" else "pending"
        if case["state"] != expected or case["plan_id"] != body.plan_id:
            raise HTTPException(409, "Sai trạng thái hoặc phương án")
        summary = summary_for(db, case)
        chosen = next((o for o in case.get("options", []) if o["plan_id"] == body.plan_id), None)
        if (not chosen or chosen["reason"] or summary["warnings"] or not case["isolation"]["feasible"]
                or summary["actions"] != case["isolation"]["actions"]):
            raise HTTPException(409, "Cần kiểm tra và mô phỏng lại")
        entry = dict(request=body.model_dump(), at=now())
        case.setdefault("decisions", []).append(entry)
        if body.action == "approve":
            case["work"] = handover(db, case, summary)
            case["state"] = "approved"
        elif body.action == "return":
            case["state"] = "returned"
        else:
            case["state"] = "pending"
        return store.save(db, case)


def display_time(case, seconds):
    if case.get("origin"):
        stamp = datetime.fromisoformat(case["origin"]) + timedelta(seconds=seconds)
        return stamp.strftime("%d/%m/%Y %H:%M")
    return clock(seconds)


def clock(seconds):
    return f"{seconds//3600:02}:{seconds//60%60:02}"


def document(case, kind):
    work = case.get("work")
    if not work:
        raise HTTPException(409, "Chưa có bản duyệt")
    def clock(s):
        return display_time(case, s)

    title = "PHIẾU CÔNG VIỆC" if kind == "work" else "DỰ THẢO THÔNG BÁO"
    code = ("BT-" if case["type"] == "maintenance" else "SC-") + case["id"][:6].upper()
    lines = [f"{title} · {code} · {case['pipe_id']}", "L-Town · DIỄN TẬP · dữ liệu mô phỏng, van giả định",
             f"Lịch dự kiến {clock(work['start'])} – {clock(work['end'])}"]
    if kind == "work":
        status = {"OPEN":"Mở", "CLOSED":"Đóng"}
        lines += [f"Bản {work['revision']} · {work['checksum']}",
                  f"Phương án {work['plan_id']}", "Van ban đầu → khi sửa → khôi phục"]
        for a in work["actions"]:
            before = status[a["before"]]
            lines.append(f"{a['valve_id']} · {before} → {status[a['status']]} → {before}")
        lines += ["Điểm kiểm tra " + ", ".join(work["points"]),
                  "Ưu tiên " + (", ".join(case.get("priority", [])) or "Chưa khai báo")]
        for decision in case["decisions"]:
            req = decision["request"]
            if req["plan_id"] == work["plan_id"]:
                lines.append(f"{req['action']} · {req['operator']} · {req['reason']}")
    labels = {"out":"Mất nước", "weak":"Nước yếu", "short":"Thiếu lượng cấp", "unknown":"Chưa xác định"}
    for group in work["groups"]:
        lines.append(f"{clock(group['start'])}–{clock(group['end'])} · {labels[group['status']]} · "
                     + ", ".join(group["nodes"]))
    if not work["groups"]:
        lines.append("Dự báo các nút tiêu thụ duy trì đủ nước.")
    lines += ["Nội bộ · Chưa đối chiếu vùng phục vụ và địa chỉ",
              "Lý do · " + (case.get("notes") or case["type"])]
    if case.get("extended_until"):
        lines.append("Dự kiến mới · " + clock(case["extended_until"]*60))
        lines.append("Chưa có dự báo cho khoảng gia hạn")
        if case.get("notice_due"):
            lines.append("Cần rà soát lại thông báo")
    if case.get("notice_review"):
        event = case["notice_review"]
        lines.append(f"Rà soát · {event['operator']} · {event['channel']} · {event['at']}")
    return "\n".join(lines)
