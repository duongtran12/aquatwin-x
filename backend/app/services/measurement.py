"""L-Town rehearsal settings only. No field calibration is implied."""

from datetime import datetime, timedelta
from fastapi import HTTPException


def policy(work, point):
    return work.get("point_rules", {}).get(point) or {
        "version": "ltown-test-1",
        "unit": "m",
        "min_m": 0,
        "max_m": 100,
        "required_m": work["required_m"],
    }


def status(work, event):
    rule = policy(work, event["asset"])
    if not rule["min_m"] <= event["pressure_m"] <= rule["max_m"]:
        return "verify"
    if not event["supplied"]:
        return "outage"
    return "pass" if event["pressure_m"] >= rule["required_m"] else "low"


def check(case, entry):
    work = case["work"]
    events = [e for e in case.get("field", []) if e["checksum"] == work["checksum"]]
    point = entry["asset"]
    when = entry["minute"]
    device = entry["device"] or "LT-" + entry["operator"]
    latest = None
    duplicate = False
    for e in events:
        if e["action"] in ("repair", "restore") or (
            e["action"] == "recheck" and e["asset"] == point
        ):
            if when < e["minute"]:
                raise HTTPException(
                    409, "Giờ đo trước lúc khôi phục hoặc yêu cầu đo lại"
                )
        if e["action"] == "reading":
            if e["asset"] == point:
                latest = e
            if (
                e.get("instrument", "LT-" + e["operator"]) == device
                and e["minute"] == when
            ):
                duplicate = True
        if e["action"] == "recheck" and e["asset"] == point:
            latest = None
    if latest and when < latest["minute"]:
        raise HTTPException(
            409, "Đã có số đo mới hơn tại điểm này. Kiểm tra lại giờ đo."
        )
    if entry["corrects"]:
        if (
            not latest
            or latest["event_id"] != entry["corrects"]
            or latest["operator"] != entry["operator"]
            or latest["minute"] != when
            or latest.get("instrument", device) != device
            or len(entry["note"].strip()) < 4
        ):
            raise HTTPException(
                409, "Chỉ sửa số vừa ghi của mình, cùng giờ và thiết bị, kèm lý do"
            )
    elif (duplicate or any(e["minute"] > when for e in events)) and len(
        entry["time_reason"].strip()
    ) < 4:
        raise HTTPException(
            409, "Máy đo trùng giờ hoặc gửi muộn. Ghi căn cứ về giờ đo."
        )
    entry.update(
        instrument=device, rule=policy(work, point), quality=status(work, entry)
    )
    if case.get("origin"):
        entry["performed_at"] = (
            datetime.fromisoformat(case["origin"]) + timedelta(minutes=when)
        ).isoformat()
    else:
        entry["exercise_day"] = when // 1440
