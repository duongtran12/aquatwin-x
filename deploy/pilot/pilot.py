"""Private, same-origin L-Town site. Upgrade existing pilot members in place."""

import asyncio
import hashlib
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from backend.app.access import ROLES, person, pilot_role, directory, unit
from backend.app.main import app
from backend.app.dependencies import get_history_store

USERS = Path(os.environ.get("AQUATWIN_MEMBERS", "/app/data/members.db"))
ORIGIN = os.environ.get("AQUATWIN_ORIGIN", "https://aquatwinx.vanhoang.online")
COOKIE = "at_session"
GROUPS = {
    "session",
    "cases",
    "plans",
    "inbox",
    "emergencies",
    "work-items",
    "alerts",
    "investigations",
    "surveys",
    "point-jobs",
    "zones",
    "examples",
    "insights",
    "replays",
    "networks",
    "me",
    "normal",
    "admin",
    "assistant",
    "documents",
}


@contextmanager
def accounts():
    db = sqlite3.connect(USERS.as_uri() + "?mode=rw", uri=True, timeout=5)
    try:
        with db:
            yield db
    finally:
        db.close()


def digest(code):
    return hashlib.sha256(code.encode()).hexdigest()


def migrate():
    with accounts() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, username TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS invitations(username TEXT PRIMARY KEY, consumed INTEGER);
        CREATE TABLE IF NOT EXISTS teams(username TEXT PRIMARY KEY, team TEXT);
        CREATE TABLE IF NOT EXISTS devices(endpoint TEXT PRIMARY KEY,username TEXT,session TEXT,subscription TEXT);
        """)
        db.execute("INSERT OR IGNORE INTO teams SELECT username,'L-Town' FROM members")
        admin = os.getenv("AQUATWIN_ADMIN_DIGEST")
        if admin:
            db.execute(
                "INSERT OR IGNORE INTO members SELECT 'admin','admin',?,1,max(expires) FROM members",
                (admin,),
            )
            db.execute("INSERT OR IGNORE INTO teams VALUES('admin','L-Town')")


migrate()


def lookup(db, session):
    return db.execute(
        """SELECT m.username,m.role,min(m.expires,s.expires) FROM sessions s JOIN members m USING(username)
        WHERE s.id=? AND m.enabled=1 AND min(m.expires,s.expires)>unixepoch()""",
        (session,),
    ).fetchone()


@app.middleware("http")
async def pilot_access(request: Request, call_next):
    path = request.url.path
    if (
        path == "/api/health/runtime"
        and request.client
        and request.client.host == "127.0.0.1"
    ):
        return await call_next(request)
    group = path.split("/")[2] if path.startswith("/api/") else ""
    if group not in GROUPS or (group == "networks" and request.method != "GET"):
        return JSONResponse({"detail": "Unavailable in pilot"}, 404)
    if (
        request.headers.get("origin", ORIGIN) != ORIGIN
        or request.headers.get("sec-fetch-site") == "cross-site"
    ):
        return JSONResponse({"detail": "Origin"}, 403)
    token = request.headers.get("authorization", "").removeprefix("Bearer ")
    session = digest(request.cookies.get(COOKIE, ""))
    login = path == "/api/session" and request.method == "GET"
    issued = None
    with accounts() as db:
        if token and len(token) <= 120:
            if login:
                db.execute("BEGIN IMMEDIATE")
            identity = db.execute(
                """SELECT m.username,m.role,m.expires FROM members m
             LEFT JOIN invitations i USING(username) WHERE digest=? AND enabled AND expires>unixepoch()
             AND (i.username IS NULL OR (? AND consumed IS NULL))""",
                (digest(token), login),
            ).fetchone()
            if identity and login:
                db.execute(
                    "UPDATE invitations SET consumed=unixepoch() WHERE username=?",
                    (identity[0],),
                )
                issued = secrets.token_urlsafe(32)
                session = digest(issued)
                db.execute("DELETE FROM sessions WHERE expires<=unixepoch()")
                db.execute(
                    "INSERT INTO sessions VALUES(?,?,unixepoch()+43200)",
                    (session, identity[0]),
                )
        else:
            identity = lookup(db, session)
        if not identity or identity[1] not in (*ROLES, "admin"):
            return JSONResponse(
                {"detail": "Mã không hợp lệ hoặc phiên đã hết hạn"}, 401
            )
        name, role, expiry = identity
        if group == "admin" and role != "admin":
            return JSONResponse({"detail": "Admin only"}, 403)
        if login:
            team = db.execute("SELECT team FROM teams WHERE username=?",(name,)).fetchone()
            limit = db.execute("SELECT expires FROM sessions WHERE id=?",(session,)).fetchone()
            result = JSONResponse({"username": name, "role": role, "expires": min(expiry,limit[0]) if limit else expiry,
                "scope": digest(json.dumps([team[0] if team else "",name,role,"l-town-24h"]))})
            if issued:
                result.set_cookie(
                    COOKIE,
                    issued,
                    httponly=True,
                    samesite="strict",
                    secure=ORIGIN.startswith("https:"),
                    max_age=43200,
                )
            return result
        if path == "/api/session" and request.method == "DELETE":
            db.execute("DELETE FROM sessions WHERE id=?", (session,))
            db.execute("DELETE FROM devices WHERE session=?", (session,))
            result = JSONResponse({"ok": True})
            result.delete_cookie(COOKIE)
            return result
        membership = db.execute("SELECT team FROM teams WHERE username=?", (name,)).fetchone()
        if not membership or not membership[0].strip():
            return JSONResponse({"detail": "Cần xác minh đội trực"}, 403)
        unit.set(membership[0])
        directory.set(dict(db.execute(
            """SELECT username,role FROM members JOIN teams USING(username)
               WHERE enabled AND expires>unixepoch() AND team=?""", membership
        )))
    person.set(name)
    pilot_role.set(role)
    request.state.session = session
    return await call_next(request)


@app.post("/api/admin/renew/{name}")
def renew(name: str):
    code = secrets.token_urlsafe(32)
    with accounts() as db:
        if not db.execute(
            "UPDATE members SET digest=? WHERE username=? AND enabled AND username IN (SELECT username FROM invitations)",
            (digest(code), name),
        ).rowcount:
            raise HTTPException(404, "Chỉ cấp lại mã cho thành viên được mời một lần")
        db.execute("UPDATE invitations SET consumed=NULL WHERE username=?", (name,))
        db.execute("DELETE FROM sessions WHERE username=?", (name,))
        db.execute("DELETE FROM devices WHERE username=?", (name,))
    return {"code": code}


class Invite(BaseModel):
    username: str = Field(pattern="^[a-z][a-z0-9-]{1,30}$")
    role: str
    team: str = Field(min_length=1, max_length=60, default="L-Town")


@app.get("/api/me/team")
def team():
    with accounts() as db:
        return [
            dict(
                username=u,
                role=r,
                team=t,
                invited=bool(
                    db.execute(
                        "SELECT 1 FROM invitations WHERE username=?", (u,)
                    ).fetchone()
                )
                if pilot_role.get() == "admin"
                else False,
            )
            for u, r, t in db.execute(
                "SELECT username,role,team FROM members LEFT JOIN teams USING(username) WHERE enabled AND expires>unixepoch()"
            )
            if pilot_role.get() == "admin"
            or (t == unit.get() and (r == pilot_role.get()
                or (pilot_role.get()=="lead" and r in ("field","engineer")) or (pilot_role.get()=="engineer" and r=="field")))
        ]


@app.post("/api/admin/invite")
def invite(body: Invite):
    if body.role not in ROLES:
        raise HTTPException(422, "Role")
    code = secrets.token_urlsafe(32)
    with accounts() as db:
        try:
            db.execute(
                "INSERT INTO members SELECT ?,?,?,1,expires FROM members WHERE username=?",
                (body.username, body.role, digest(code), person.get()),
            )
            db.execute("INSERT INTO teams VALUES(?,?)", (body.username, body.team))
            db.execute("INSERT INTO invitations VALUES(?,NULL)", (body.username,))
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, "Tên đã dùng") from exc
    return {"code": code}


@app.post("/api/admin/revoke/{name}")
def revoke(name: str):
    with accounts() as db:
        if not db.execute(
            "UPDATE members SET enabled=0 WHERE username=? AND role!='admin'", (name,)
        ).rowcount:
            raise HTTPException(404, "User")
        db.execute("DELETE FROM sessions WHERE username=?", (name,))
        db.execute("DELETE FROM devices WHERE username=?", (name,))
    return {"ok": True}


@app.get("/api/me/events")
async def events(request: Request):
    key = request.state.session

    async def stream():
        cursor = request.headers.get("last-event-id", "")
        for tick in range(100):
            if await request.is_disconnected():
                return
            with accounts() as db:
                if not lookup(db, key):
                    yield "event: expired\ndata: 1\n\n"
                    return
            from contextlib import closing

            with closing(sqlite3.connect(get_history_store().database_path)) as db:
                rows = db.execute("SELECT name FROM sqlite_master WHERE type='table'")
                names = {r[0] for r in rows}
                stamp = digest(
                    str(
                        [
                            db.execute(f"SELECT max(rowid) FROM {table}").fetchone()[0]
                            for table in (
                                "operation_events",
                                "work_audit",
                                "inbox",
                                "receipts",
                                "field_images",
                            )
                            if table in names
                        ]
                    )
                )
            if stamp != cursor:
                cursor = stamp
                yield f"id: {stamp}\ndata: refresh\n\n"
            elif tick % 10 == 0:
                yield ": keepalive\n\n"
            await asyncio.sleep(1.5)

    return StreamingResponse(
        stream(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"}
    )


# Web Push is opt-in. No external service is contacted before subscription.
import json
import re


@app.get("/api/me/devices")
def devices():
    return {
        "public_key": os.environ.get("VAPID_PUBLIC", "")
        if os.path.isfile(os.getenv("VAPID_FILE", ""))
        else ""
    }


@app.post("/api/me/devices")
def subscribe(request: Request, body: dict):
    from pywebpush import WebPusher

    if not devices()["public_key"]:
        raise HTTPException(503, "Push disabled")
    endpoint = body.get("endpoint", "")
    if not isinstance(endpoint, str) or not re.fullmatch(
        r"https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[A-Za-z0-9:._~/?%=&+-]{10,3072}",
        endpoint,
    ):
        raise HTTPException(422, "Unsupported endpoint")
    try:
        sub = {
            "endpoint": endpoint,
            "keys": {k: body["keys"][k] for k in ("p256dh", "auth")},
        }
        if len(json.dumps(sub["keys"])) > 400:
            raise ValueError()
        WebPusher(sub)
    except Exception as exc:
        raise HTTPException(422, "Invalid subscription") from exc
    with accounts() as db:
        if not lookup(db, request.state.session):
            raise HTTPException(401, "Session")
        db.execute(
            "INSERT OR REPLACE INTO devices VALUES(?,?,?,?)",
            (endpoint, person.get(), request.state.session, json.dumps(sub)),
        )
    return {"ok": True}


def deliver():
    from pywebpush import webpush, WebPushException
    from contextlib import closing

    path = get_history_store().database_path
    with closing(sqlite3.connect(path, timeout=5)) as db, db:
        if not db.execute(
            "SELECT 1 FROM sqlite_master WHERE name='recipients'"
        ).fetchone():
            return
        jobs = db.execute("""SELECT r.message,r.username,i.case_id,i.role,c.payload FROM recipients r
            JOIN inbox i ON i.id=r.message JOIN operation_cases c ON c.id=i.case_id WHERE r.sent='queued' LIMIT 10""").fetchall()
        for message, name, key, role, payload in jobs:
            case = json.loads(payload)
            target = case.get("handoff") or case.get("dispatch") or {}
            if role == "field" and target.get("assignee_id") != name:
                result = "superseded"
            else:
                result = "inbox"
                with accounts() as users:
                    eligible = users.execute(
                        """SELECT 1 FROM members JOIN teams USING(username)
                        WHERE username=? AND role=? AND team=? AND enabled AND expires>unixepoch()""",
                        (name, role, case.get("scope_team", "L-Town")),
                    ).fetchone()
                    for url, session, sub in users.execute(
                        "SELECT endpoint,session,subscription FROM devices WHERE username=?",
                        (name,),
                    ).fetchall():
                        identity = lookup(users, session)
                        if not eligible or not identity or identity[0] != name:
                            users.execute(
                                "DELETE FROM devices WHERE session=?", (session,)
                            )
                            continue
                        try:
                            webpush(
                                subscription_info=json.loads(sub),
                                data=json.dumps({"case": key, "id": digest(message)}),
                                vapid_private_key=os.environ["VAPID_FILE"],
                                vapid_claims={"sub": ORIGIN},
                                timeout=5,
                                ttl=600,
                            )
                            result = "sent"
                        except WebPushException as e:
                            if getattr(e.response, "status_code", 0) in (404, 410):
                                users.execute(
                                    "DELETE FROM devices WHERE endpoint=?", (url,)
                                )
                            result = "failed"
            db.execute(
                "UPDATE recipients SET sent=? WHERE message=? AND username=?",
                (result, message, name),
            )
            db.commit()


def push_loop():
    while True:
        time.sleep(5)
        try:
            deliver()
        except Exception as exc:
            from backend.app.services.monitor import note

            note("push", type(exc).__name__)


if devices()["public_key"]:
    from threading import Thread

    Thread(target=push_loop, daemon=True).start()
