"""One versioned view for reports, charts and grounded answers."""

from .measurement import status
from .workflow import display_time


def outcome(case, summary=None):
    work = case.get("work") or {}
    events = [
        e for e in case.get("field", []) if work and e["checksum"] == work["checksum"]
    ]
    revisions = {
        a["proposal"]["reading"]: a
        for a in case.get("amendments", [])
        if a["decision"] == "approve" and a["proposal"].get("reading")
    }
    corrected = {e["corrects"] for e in events if e.get("corrects")}
    first, confirmed, retries, readings = {}, {}, [], []
    for e in events:
        if e["action"] == "recheck":
            confirmed.pop(e["asset"], None)
        if (
            e["action"] != "reading"
            or e["asset"] not in work["points"]
            or e["event_id"] in corrected
        ):
            continue
        node = e["asset"]
        amendment = revisions.get(e["event_id"])
        if amendment:
            change = amendment["proposal"]
            e = {
                **e,
                "pressure_m": change["pressure_m"],
                "supplied": change["supplied"],
            }
        quality = status(work, e)
        passed = quality == "pass"
        if node in first and node not in retries:
            retries.append(node)
        first.setdefault(node, passed)
        if passed:
            confirmed.setdefault(node, display_time(case, e["minute"] * 60))
        else:
            confirmed.pop(node, None)
        readings.append(
            {
                "node": node,
                "minute": e["minute"],
                "pressure": e["pressure_m"],
                "passed": passed,
                "supplied": e["supplied"],
                "quality": quality,
                "recorded_at": e.get("at"),
                "event_id": e["event_id"],
                "amendment": amendment["version"] if amendment else None,
            }
        )
    outage = None
    if (
        summary
        and summary.get("case_id") == case["id"]
        and summary.get("versions") == work.get("versions")
        and summary.get("intervals") is not None
        and not summary.get("warnings")
        and not any(x.get("unknown") for x in summary["trends"]["plan"])
    ):
        outage = sum(
            (p["end"] - p["start"]) // 60
            for rows in summary["intervals"].values()
            for p in rows
            if p["status"] == "out"
        )
    unknown = sorted(set(work.get("points", [])) - set(first))
    return {
        "outage": outage,
        "first_pass": sum(first.values()),
        "measured": len(first),
        "missing": len(unknown),
        "unmeasured": unknown,
        "retries": retries,
        "readings": readings,
        "confirmed": confirmed,
        "closed_at": next(
            (e.get("at") for e in events if e["action"] == "close"), None
        ),
        "updated_at": case.get("updated_at"),
        "investigation": case.get("investigation_id"),
        "scheduled": [work.get("start"), work.get("end")],
        "performed": [
            (e["action"], e["minute"])
            for e in events
            if e["action"] in ("isolate", "restore", "repair")
        ],
        "pending_review": bool(case.get("followup")),
        "coverage": next(
            (
                o.get("coverage")
                for o in case.get("options", [])
                if o.get("plan_id") == case.get("plan_id")
            ),
            None,
        ),
        "revision": case["revision"],
        "source": case.get("source", "legacy"),
    }


def line(result):
    times = ", ".join(
        f"{node} {result['confirmed'][node]}"
        for node in result["retries"]
        if node in result["confirmed"]
    )
    minutes = result["outage"] if result["outage"] is not None else "—"
    return (
        f"v{result['revision']} · WNTR dự báo {minutes} phút-nút mất cấp · Đạt lần đầu "
        f"{result['first_pass']}/{result['measured']} điểm đã đo · Chưa đo {result['missing']}"
        + (" · Xác nhận đạt sau đo lại " + times if times else "")
        + (" · Cần xác minh đính chính" if result["pending_review"] else "")
    )
