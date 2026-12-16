"""Recalculate closing conditions inside the transaction that writes the decision."""

from hashlib import sha256


def check(db, case):
    from .field import progress

    work = case["work"]
    p = progress(case)
    team = case.get("dispatch") or {}
    holder = team.get("recipient", "")
    missing = []

    def block(code, asset="", owner=holder):
        missing.append({"code": code, "asset": asset, "owner": owner})

    if not team.get("accepted") or team.get("checksum") != work["checksum"]:
        block("accept")
    if case.get("hold") or case.get("handoff") or case.get("needs_reconciliation"):
        block("handoff")
    if p["stuck"] or p["isolate"] or not p["repaired"] or p["restore"]:
        block("restore")
    if case.get("notice_due"):
        block("notice", owner="lead")
    for node, who in p["pending"].items():
        block("reading", node, who or holder)
    for j in case.get("point_jobs", {}).values():
        if j["state"] != "done":
            block("point", j["asset"], j["holder"])
    events = [e for e in case.get("field", []) if e["checksum"] == work["checksum"]]
    if work.get("photo_policy") == "repair_after" and p["repaired"]:
        repair = next(e for e in events if e["action"] == "repair")
        rows = db.execute(
            """SELECT image,sha FROM field_images WHERE case_id=? AND event_id=?
            AND checksum=? AND kind='after'""",
            (case["id"], repair["event_id"], work["checksum"]),
        )
        if not any(row[0] and sha256(row[0]).hexdigest() == row[1] for row in rows):
            block("photo", repair["event_id"])
    if (
        not events
        or events[-1]["action"] != "finish"
        or events[-1]["operator"] != holder
    ):
        block("finish")
    return missing


def attach(db, c):
    if (
        c.get("state") == "active"
        and (c.get("work") or {}).get("actions") is not None
        and c.get("dispatch")
    ):
        c["closing_blocks"] = check(db, c)
    else:
        c.pop("closing_blocks", None)
    return c
