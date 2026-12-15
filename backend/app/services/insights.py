"""Summarise the final work order of each case, not every simulated option."""

import json
from datetime import datetime

from .shift import LOCAL, stage


def calendar_day(iso):
    return datetime.fromisoformat(iso).astimezone(LOCAL).date()


def summarize(
    db,
    *,
    examples=False,
    start=None,
    end=None,
    kind=None,
    pipe=None,
    status=None,
    source=None,
    network=None,
):
    results = []
    for row in db.execute("SELECT payload FROM operation_cases ORDER BY rowid DESC"):
        case = json.loads(row[0])
        from backend.app.access import visible
        if not examples and not visible(case):
            continue
        origin = "example" if examples else case.get("source", "legacy")
        if (
            (source and source != origin)
            or (network and network != case.get("network_id"))
            or (kind and kind != case["type"])
            or (status and status != case["state"])
            or (pipe and pipe.casefold() != case["pipe_id"].casefold())
        ):
            continue
        closed = case["state"] == "closed"
        day = calendar_day(case["updated_at"])
        if (start and day < start) or (end and day > end):
            continue
        owner, task = stage(case)
        item = dict(
            id=case["id"],
            pipe=case["pipe_id"],
            type=case["type"],
            revision=case["revision"],
            source=origin,
            day=day.isoformat(),
            state=case["state"],
            owner=owner,
            task=task,
            outage=None,
            first_pass=None,
            measured=None,
            missing=None,
            retries=[],
            readings=[],
        )
        work = case.get("work")
        if closed and work:
            result = db.execute(
                "SELECT result_json FROM run_history WHERE run_id=? AND run_type='operation'",
                (work["plan_id"],),
            ).fetchone()
            if result:
                summary = json.loads(result[0])
                periods = summary.get("intervals")
                if (
                    summary["case_id"] == case["id"]
                    and summary["versions"] == work["versions"]
                    and periods is not None
                    and not summary.get("warnings")
                    and not any(x.get("unknown") for x in summary["trends"]["plan"])
                ):
                    item["outage"] = sum(
                        (p["end"] - p["start"]) // 60
                        for rows in periods.values()
                        for p in rows
                        if p["status"] == "out"
                    )
            first = {}
            for e in case.get("field", []):
                if (
                    e["action"] != "reading"
                    or e["checksum"] != work["checksum"]
                    or e["asset"] not in work["points"]
                ):
                    continue
                node = e["asset"]
                passed = e["supplied"] and e["pressure_m"] >= work["required_m"]
                if node in first and node not in item["retries"]:
                    item["retries"].append(node)
                first.setdefault(node, passed)
                item["readings"].append(
                    dict(
                        node=node,
                        minute=e["minute"],
                        pressure=e["pressure_m"],
                        passed=passed,
                        event_id=e["event_id"],
                    )
                )
            item.update(
                first_pass=sum(first.values()),
                measured=len(first),
                missing=len(set(work["points"]) - set(first)),
            )
        results.append(item)
    return results
