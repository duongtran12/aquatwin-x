"""Transactional projection. Never decode full hydraulic histories on a queue read."""

import json

from backend.app.access import current, person, unit

FIELDS = (
    "id",
    "type",
    "updated_at",
    "created_at",
    "verified_at",
    "revision",
    "pipe_id",
    "origin",
    "planned_start",
    "location",
    "shift_holder",
    "notice_due",
    "scope_team",
    "detected_at",
)
ROUTE = ("assignee_id", "recipient", "due", "at")


def write(db, case):
    from .shift import stage

    compact = {k: case[k] for k in FIELDS if k in case}
    compact["stage"] = stage(case)
    compact["stop_review"] = bool(case.get("stop_review"))
    for name in ("dispatch", "handoff"):
        if case.get(name):
            compact[name] = {k: v for k, v in case[name].items() if k in ROUTE}
    compact["point_jobs"] = {
        key: {k: v for k, v in row.items() if k != "events"}
        for key, row in case.get("point_jobs", {}).items()
        if row["state"] != "done"
    }
    recipients = [
        (compact.get(k) or {}).get("assignee_id") for k in ("dispatch", "handoff")
    ]
    db.execute(
        """INSERT OR REPLACE INTO queue_cases(id,team,assigned,incoming,points,projection)
                  VALUES(?,?,?,?,?,?)""",
        (
            case["id"],
            case.get("scope_team", "L-Town"),
            *recipients,
            int(bool(compact["point_jobs"])),
            json.dumps(compact, separators=(",", ":")),
        ),
    )


def initialize(db):
    if db.execute("SELECT 1 FROM work_migrations WHERE name='VH20'").fetchone():
        return
    db.execute("""CREATE TABLE IF NOT EXISTS queue_cases(id TEXT PRIMARY KEY,team TEXT,assigned TEXT,
        incoming TEXT,points INTEGER,projection TEXT NOT NULL)""")
    db.execute(
        "CREATE INDEX IF NOT EXISTS queue_scope ON queue_cases(team,assigned,incoming)"
    )
    for event in ("DELETE", "UPDATE"):
        db.execute(f"""CREATE TRIGGER IF NOT EXISTS queue_reset_{event} AFTER {event} ON operation_cases
            BEGIN DELETE FROM queue_cases WHERE id=OLD.id; END""")
    if db.execute(
        "INSERT OR IGNORE INTO work_migrations VALUES('VH20',datetime('now'))"
    ).rowcount:
        for row in db.execute("SELECT payload FROM operation_cases"):
            write(db, json.loads(row[0]))


def cases(db):
    if current.get() in ("admin", "viewer"):
        return
    query = "SELECT projection FROM queue_cases WHERE team=?"
    args = [unit.get()]
    if current.get() == "field" and person.get():
        query += " AND (assigned=? OR incoming=? OR points=1)"
        args.extend([person.get(), person.get()])
    for (payload,) in db.execute(query, args):
        yield json.loads(payload)
    # Downgrades and old imports can leave no projection. Apply the same ACLs in queue().
    for (
        payload,
    ) in db.execute("""SELECT c.payload FROM operation_cases c LEFT JOIN queue_cases q ON c.id=q.id
                                  WHERE q.id IS NULL"""):
        yield json.loads(payload)
