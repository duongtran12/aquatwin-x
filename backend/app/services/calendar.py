"""Use half-open UTC intervals and a separate exercise clock."""

import json
from datetime import datetime

from fastapi import HTTPException

from ..access import visible


def slot(c):
    if c["state"] in ("closed", "cancelled") or not c.get("pipe_id"):
        return None
    absolute = bool(c.get("origin"))
    stamp = int(datetime.fromisoformat(c["origin"]).timestamp()) if absolute else 0
    plan = c.get("work") or c.get("isolation") or {}
    assets = {"pipe/" + c["pipe_id"]}
    for v in plan.get("actions", []):
        assets.add("valve/" + v["valve_id"])
        if v.get("link_id"):
            assets.add("pipe/" + v["link_id"])
    assets.update("pipe/" + k for k in c.get("open_links", []))
    for v in c.get("standby", []):
        if v.startswith("V_") and v.count("_") >= 2:
            assets.add("pipe/" + v[2:].rsplit("_", 1)[0])
    selected = next(
        (o for o in c.get("options", []) if o["plan_id"] == c.get("plan_id")), {}
    )
    nodes = set(selected.get("affected", []))
    assets.update("node/" + n for n in nodes)
    zone = c.get("zone") or {}
    if nodes.intersection(zone.get("nodes", [])):
        assets.add("zone/" + zone["name"])
    for who in [c.get("dispatch"), c.get("handoff")]:
        if who and who.get("assignee_id"):
            assets.add("crew/" + who["assignee_id"])
    for job in c.get("point_jobs", {}).values():
        if job["state"] != "done":
            assets.update("crew/" + job[name] for name in ("holder", "recipient"))
    window = c.get("network_id", "l-town-24h") + ("/utc" if absolute else "/exercise")
    start = stamp + c["planned_start"]
    end = stamp + max(c["planned_end"], (c.get("extended_until") or 0) * 60)
    return window, start, end, sorted(assets)


def write(db, c, initial=False):
    if c.get("needs_reconciliation") and not initial:
        return
    spec = slot(c)
    reserved = bool(c.get("work") or c.get("needs_reconciliation"))
    if spec:
        scope, start, end, assets = spec
        if reserved and not initial and not c.get("stop_review"):
            for _, other in overlaps(db, c, spec, True):
                if other["reserved"]:
                    raise HTTPException(
                        409,
                        "Trùng lịch tài sản đã giữ. Xem lịch, điều phối hoặc đổi giờ trước khi tiếp tục.",
                    )
    db.execute("DELETE FROM asset_slots WHERE case_id=?", (c["id"],))
    if spec:
        db.executemany(
            "INSERT INTO asset_slots VALUES(?,?,?,?,?,?)",
            ((c["id"], scope, asset, start, end, int(reserved)) for asset in assets),
        )


def overlaps(db, c, spec, only_reserved=False):
    scope, start, end, assets = spec
    seen = set()
    for i in range(0, len(assets), 400):
        chunk = assets[i : i + 400]
        sql = (
            """SELECT a.*, c.payload FROM asset_slots a JOIN operation_cases c ON c.id=a.case_id
             WHERE a.scope=? AND a.starts<? AND a.ends>? AND a.case_id!=? AND a.asset IN ("""
            + ",".join("?" for _ in chunk)
            + ")"
        )
        if only_reserved:
            sql += " AND a.reserved=1"
        for row in db.execute(
            sql + " ORDER BY a.reserved DESC,a.starts",
            (scope, end, start, c["id"], *chunk),
        ):
            if row["case_id"] not in seen:
                seen.add(row["case_id"])
                yield row["case_id"], row


def inspect(db, c):
    spec = slot(c)
    if not spec:
        return []
    rows = []
    for key, row in overlaps(db, c, spec):
        can = visible(json.loads(row["payload"]))
        if not can and not row["reserved"]:
            continue
        rows.append(
            {
                "case_id": key if can else None,
                "reserved": bool(row["reserved"]),
                "asset": row["asset"] if can else None,
                "starts": row["starts"],
                "ends": row["ends"],
                "absolute": bool(c.get("origin")),
            }
        )
        if len(rows) >= 30:
            break
    return rows


def initialize(db):
    if db.execute("SELECT 1 FROM work_migrations WHERE name='VH14'").fetchone():
        return
    db.execute("""CREATE TABLE IF NOT EXISTS asset_slots(case_id TEXT,scope TEXT,asset TEXT,
         starts INTEGER,ends INTEGER,reserved INTEGER,PRIMARY KEY(case_id,asset))""")
    db.execute(
        "CREATE INDEX IF NOT EXISTS slot_window ON asset_slots(scope,asset,starts,ends)"
    )
    if db.execute(
        "INSERT OR IGNORE INTO work_migrations VALUES('VH14',datetime('now'))"
    ).rowcount:
        for (raw,) in db.execute("SELECT payload FROM operation_cases"):
            write(db, json.loads(raw), initial=True)
