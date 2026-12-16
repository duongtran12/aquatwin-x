"""Append-only work history and legacy references awaiting human reconciliation."""

import json

from ..access import current, person, require_role, unit
from .operations import encode, now


def record(db, kind, key, version, action, details):
    db.execute(
        "INSERT INTO work_audit VALUES(?,?,?,?,?,?,?,?,?)",
        (
            unit.get(),
            kind,
            key,
            version,
            action,
            current.get(),
            person.get(),
            now(),
            encode(details),
        ),
    )


def migrate(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS work_migrations(name TEXT PRIMARY KEY, applied TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS work_audit(
          scope_team TEXT NOT NULL, kind TEXT NOT NULL, object_id TEXT NOT NULL,
          version INTEGER NOT NULL, action TEXT NOT NULL, role TEXT NOT NULL, actor TEXT NOT NULL,
          recorded TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(kind, object_id, version));
        CREATE TABLE IF NOT EXISTS work_review(
          scope_team TEXT NOT NULL, kind TEXT NOT NULL, object_id TEXT NOT NULL,
          reference TEXT NOT NULL, original TEXT NOT NULL, PRIMARY KEY(kind,object_id,reference));
    """)
    if db.execute("SELECT 1 FROM work_migrations WHERE name='VH02'").fetchone():
        return
    db.execute("BEGIN IMMEDIATE")
    if not db.execute(
        "INSERT OR IGNORE INTO work_migrations VALUES('VH02',?)", (now(),)
    ).rowcount:
        return

    def flag(obj, kind, ref, text):
        if text:
            db.execute(
                "INSERT OR IGNORE INTO work_review VALUES(?,?,?,?,?)",
                (obj.get("scope_team", "L-Town"), kind, obj["id"], ref, text),
            )

    # Historical free text is evidence, never a grant of access.
    for row in db.execute("SELECT payload FROM operation_cases"):
        case = json.loads(row[0])
        for key in ("dispatch", "handoff"):
            route = case.get(key) or {}
            if not route.get("assignee_id"):
                flag(case, key, key, route.get("recipient"))
        for event in case.get("field", []):
            if event.get("owner") and not event.get("assignee_id"):
                flag(case, "reading", event["event_id"], event["owner"])
    for row in db.execute("SELECT payload FROM operation_urgent"):
        item = json.loads(row[0])
        if not item.get("created_by"):
            flag(item, "urgent", "recipient", item.get("recipient"))


def review(store):
    require_role("lead")
    with store.transaction() as db:
        return [
            dict(r)
            for r in db.execute(
                "SELECT kind,object_id,reference,original FROM work_review WHERE scope_team=? ORDER BY rowid",
                (unit.get(),),
            )
        ]
