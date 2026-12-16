"""Small rehearsal photographs and role inbox, stored with the SQLite backup."""

import hashlib
import json
from datetime import datetime, timezone
from io import BytesIO
from uuid import uuid4

from fastapi import HTTPException
from PIL import Image, ImageOps

from backend.app.access import current, require_role, person, visible, directory

LIMIT = 5 * 1024 * 1024


def initialize(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS recipients(message TEXT, username TEXT, sent TEXT DEFAULT 'queued', PRIMARY KEY(message,username));
        CREATE TABLE IF NOT EXISTS receipts(message TEXT,username TEXT,seen TEXT,PRIMARY KEY(message,username));
        CREATE TABLE IF NOT EXISTS field_images(
            id TEXT PRIMARY KEY, case_id TEXT NOT NULL, event_id TEXT NOT NULL,
            checksum TEXT NOT NULL, asset TEXT NOT NULL, kind TEXT NOT NULL,
            sha TEXT NOT NULL, image BLOB NOT NULL, thumbnail BLOB NOT NULL,
            UNIQUE(case_id,event_id,checksum,sha));
        CREATE TABLE IF NOT EXISTS inbox(
            id TEXT PRIMARY KEY, case_id TEXT NOT NULL, revision INTEGER NOT NULL,
            role TEXT NOT NULL, task TEXT NOT NULL, created TEXT NOT NULL, seen TEXT);
        CREATE INDEX IF NOT EXISTS inbox_role_date ON inbox(role, created);
        CREATE TABLE IF NOT EXISTS cloud_jobs(
            kind TEXT NOT NULL, reference TEXT NOT NULL, state TEXT NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0, available REAL NOT NULL DEFAULT 0,
            owner TEXT, detail TEXT, PRIMARY KEY(kind,reference));
    """)


def enqueue(db, kind, reference):
    from .cloud import enabled

    if enabled(kind):
        db.execute(
            "INSERT OR IGNORE INTO cloud_jobs(kind,reference,state) VALUES(?,?,'queued')",
            (kind, reference),
        )


def sanitize(content):
    if len(content) > LIMIT:
        raise HTTPException(413, "Ảnh vượt 5 MB / Image exceeds 5 MB")
    try:
        with Image.open(BytesIO(content), formats=("JPEG", "PNG", "WEBP")) as image:
            if image.width * image.height > 16000000 or getattr(image, "is_animated", False):
                raise ValueError()
            rgb = ImageOps.exif_transpose(image).convert("RGB")
            rgb.info.clear()
            rgb.thumbnail((2400, 2400))
            output = BytesIO()
            rgb.save(output, "JPEG", quality=88)
            rgb.thumbnail((300, 300))
            thumb = BytesIO()
            rgb.save(thumb, "JPEG", quality=78)
            return output.getvalue(), thumb.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError, SyntaxError) as error:
        raise HTTPException(
            422, "Cần ảnh JPEG, PNG, WebP tĩnh dưới 16 MP / Invalid photo"
        ) from error


def attach(store, key, event, checksum, kind, content):
    require_role("field")
    image, thumb = sanitize(content)
    sha = hashlib.sha256(image).hexdigest()
    with store.transaction(True) as db:
        case = store.get(db, key)
        entry = next(
            (
                e
                for e in case.get("field", [])
                if e["event_id"] == event and e["checksum"] == checksum
            ),
            None,
        )
        if not entry or (case.get("work") or {}).get("checksum") != checksum:
            raise HTTPException(409, "Phiếu hoặc sự kiện đã thay đổi / Stale event")
        prior = db.execute(
            "SELECT id,sha FROM field_images WHERE case_id=? AND event_id=? AND checksum=?",
            (key, event, checksum),
        ).fetchall()
        for row in prior:
            if row["sha"] == sha:
                return {"id": row["id"]}
        if case["state"] != "active" or case.get("stop_review") or case.get("handoff") or case.get("hold") or entry["action"] == "close":
            raise HTTPException(409, "Hồ sơ đã khóa / Locked")
        if len(prior) >= 3:
            raise HTTPException(409, "Tối đa ba ảnh / Photo limit reached")
        if kind == "meter" and entry["action"] != "reading":
            raise HTTPException(422, "Chọn lần đo / Select a reading")
        identifier = uuid4().hex
        db.execute(
            "INSERT INTO field_images VALUES(?,?,?,?,?,?,?,?,?)",
            (identifier, key, event, checksum, entry["asset"], kind, sha, image, thumb),
        )
        enqueue(db, "s3", identifier)
        if person.get():
            # Add a new revision only on the personal pilot, so the latest photo
            # can never be grafted onto an already published PDF.
            case.setdefault("photo_ids",[]).append(identifier)
            store.save(db,case)
            return {"id": identifier,"case":case}
        return {"id": identifier}


def images(store, key, image_id=None, thumbnail=False):
    if current.get() not in ("local", "engineer", "lead", "field"):
        raise HTTPException(403, "Restricted field evidence")
    with store.transaction() as db:
        store.get(db, key)
        if not image_id:
            return [
                dict(r)
                for r in db.execute(
                    """
                SELECT i.id,i.event_id,i.checksum,i.asset,i.kind,i.sha,COALESCE(j.state,'local') AS sync
                FROM field_images i LEFT JOIN cloud_jobs j ON j.kind='s3' AND j.reference=i.id
                WHERE i.case_id=? ORDER BY i.rowid""",
                    (key,),
                )
            ]
        column = "thumbnail" if thumbnail else "image"
        row = db.execute(
            f"SELECT {column} FROM field_images WHERE case_id=? AND id=?", (key, image_id)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Image missing")
        return row[0]


def notify(db, case, role, task, created):
    message = f"{case['id']}-{case['revision']}-{role}-{task}"
    inserted = db.execute(
        "INSERT OR IGNORE INTO inbox VALUES(?,?,?,?,?,?,NULL)",
        (message, case["id"], case["revision"], role, task, created),
    )
    if inserted.rowcount and directory.get():
        from backend.app.access import same_unit
        if not same_unit(case):
            return
        for username, target in directory.get().items():
            if target!=role:
                continue
            route = case.get("handoff") if task=="receive" else case.get("dispatch") if role=="field" else None
            if route and route.get("assignee_id")!=username:
                continue
            db.execute("INSERT OR IGNORE INTO recipients(message,username) VALUES(?,?)",(message,username))
    if inserted.rowcount and task in ("accept", "low"):
        enqueue(db, "sns", message)


def changed(db, case):
    from .shift import stage

    role, task = stage(case)
    stamp = case["updated_at"]
    if task=="reading" and (case.get("field") or [{}])[-1].get("action")=="recheck":
        notify(db,case,"field","low",stamp)
    if task in {"review", "returned", "accept", "close", "replan", "assign"}:
        notify(db, case, role, task, stamp)
    if case.get("handoff"):
        notify(db, case, role, "receive", stamp)
    change = (case.get("coordination") or [{}])[-1]
    if change.get("revision")==case["revision"]-1 and change.get("action") in ("hold","recall","release","decline"):
        for target in {"lead", role}:
            if target:
                notify(db,case,target,change["action"],stamp)
    if change.get("revision")==case["revision"]-1:
        if change["action"]=="hold":
            notify(db,case,"field","hold",stamp)
        previous=change.get("previous")
        if previous and (directory.get() or {}).get(previous)=="field" and previous not in {
            (case.get(k) or {}).get("assignee_id") for k in ("dispatch","handoff")
        }:
            revoke(db,case,previous,stamp)
    if case.get("notice_due"):
        notify(db, case, "lead", "notice", stamp)
    last = (case.get("field") or [None])[-1]
    if (
        last
        and last["action"] == "reading"
        and last["revision"] + 1 == case["revision"]
        and (last.get("quality")=="verify" or not last["supplied"] or last["pressure_m"] < case["work"]["required_m"])
    ):
        for target in ("field", "lead"):
            notify(db, case, target, "low", stamp)


def inbox(store):
    role = current.get()
    now = datetime.now(timezone.utc)
    with store.transaction(True) as db:
        for row in db.execute(
            "SELECT payload FROM operation_cases WHERE json_extract(payload,'$.state')='approved'"
        ):
            case = json.loads(row[0])
            from backend.app.access import same_unit
            if not same_unit(case):
                continue
            assignment = case.get("dispatch")
            if (
                assignment
                and not assignment.get("accepted")
                and datetime.fromisoformat(assignment["due"]) <= now
            ):
                notify(db, case, "lead", "late", now.isoformat())
        if person.get():
            rows=db.execute("""SELECT i.id,i.case_id,i.revision,i.role,i.task,i.created,r.seen,c.revision latest,
               json_extract(c.payload,'$.pipe_id') pipe,json_extract(c.payload,'$.type') type,p.sent delivery,c.payload
               FROM recipients p JOIN inbox i ON i.id=p.message JOIN operation_cases c ON c.id=i.case_id
               LEFT JOIN receipts r ON r.message=p.message AND r.username=p.username
               WHERE p.username=? AND i.role=? ORDER BY i.created DESC LIMIT 100""",(person.get(),role))
            from backend.app.access import same_unit
            messages=[]
            for r in rows:
                item=json.loads(r["payload"])
                if r["task"]=="revoked" and same_unit(item):
                    messages.append(dict(revoked=True,**{k:r[k] for k in ("id","task","role","created","seen","case_id","type")}))
                elif visible(item):
                    messages.append({k:r[k] for k in r.keys() if k!="payload"})
            return messages
        rows = db.execute(
            """
            SELECT i.*, c.revision AS latest, json_extract(c.payload,'$.pipe_id') AS pipe,
                   json_extract(c.payload,'$.type') AS type, j.state AS delivery
            FROM inbox i JOIN operation_cases c ON c.id=i.case_id
            LEFT JOIN cloud_jobs j ON j.kind='sns' AND j.reference=i.id
            WHERE i.role=? OR ?='local' ORDER BY i.created DESC LIMIT 60""",
            (role, role),
        )
        return [dict(row) for row in rows]


def mark_read(store, message):
    role = current.get()
    with store.transaction(True) as db:
        if person.get():
            row=db.execute("SELECT case_id,task FROM inbox JOIN recipients ON id=message WHERE id=? AND username=? AND role=?",(message,person.get(),role)).fetchone()
            if not row:
                raise HTTPException(404,"Message")
            if row[1]!="revoked":
                store.get(db,row[0])
            db.execute("INSERT OR IGNORE INTO receipts VALUES(?,?,?)",(message,person.get(),datetime.now(timezone.utc).isoformat()))
            return {"read":True}
        updated = db.execute(
            """UPDATE inbox SET seen=COALESCE(seen,?)
            WHERE id=? AND (role=? OR ?='local')""",
            (datetime.now(timezone.utc).isoformat(), message, role, role),
        )
        if not updated.rowcount:
            raise HTTPException(404, "Message not found")
        return {"read": True}


def revoke(db,case,previous,stamp):
    token=f"{case['id']}-{case['revision']}-field-revoked"
    db.execute("INSERT OR IGNORE INTO inbox VALUES(?,?,?,?,?,?,NULL)",
               (token,case["id"],case["revision"],"field","revoked",stamp))
    db.execute("INSERT OR IGNORE INTO recipients VALUES(?,?,'inbox')",(token,previous))
