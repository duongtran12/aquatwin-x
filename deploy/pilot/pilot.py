"""Private L-Town pilot. Only the operations UI can reach the existing service."""
import hashlib
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

from fastapi import Request
from fastapi.responses import JSONResponse

from backend.app.access import ROLES
from backend.app.main import app

USERS = Path("/app/data/members.db")
ROLE_KEYS = json.loads(Path(os.environ["AQUATWIN_ACCESS_FILE"]).read_text())
GROUPS = {
    "session", "cases", "plans", "inbox", "emergencies", "work-items", "alerts",
    "examples", "insights", "replays", "networks",
}


def member(secret):
    if not secret or len(secret) > 120:
        return None
    digest = hashlib.sha256(secret.encode()).hexdigest()
    with closing(sqlite3.connect(f"file:{USERS}?mode=ro", uri=True)) as db:
        return db.execute(
            """SELECT username,role FROM members
               WHERE digest=? AND enabled=1 AND expires>unixepoch()""", (digest,)
        ).fetchone()


@app.middleware("http")
async def pilot_access(request: Request, call_next):
    path = request.url.path
    if path == "/api/health/runtime" and request.client and request.client.host == "127.0.0.1":
        return await call_next(request)
    group = path.split("/")[2] if path.startswith("/api/") else ""
    if group not in GROUPS or (group == "networks" and request.method != "GET"):
        return JSONResponse({"detail": "Unavailable in pilot"}, status_code=404)
    credential = request.headers.get("authorization", "")
    identity = member(credential[7:]) if credential.startswith("Bearer ") else None
    if not identity or identity[1] not in ROLES:
        return JSONResponse({"detail": "Cần mã cá nhân / Sign in required"}, status_code=401)
    username, role = identity
    if path == "/api/session" and request.method == "GET":
        return JSONResponse({"role": role, "username": username})
    # The internal role keys are never sent to a browser.
    headers = [(k,v) for k,v in request.scope["headers"] if k.lower()!=b"authorization"]
    headers.append((b"authorization", ("Bearer " + ROLE_KEYS[role]).encode()))
    request.scope["headers"] = headers
    result = await call_next(request)
    if request.method not in ("GET","HEAD"):
        print("pilot", username, role, request.method, group, result.status_code, flush=True)
    return result
