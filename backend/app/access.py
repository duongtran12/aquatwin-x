"""Role tokens for the isolated L-Town rehearsal deployment."""

from contextvars import ContextVar
from hmac import compare_digest
import json
import os
from pathlib import Path

from fastapi import HTTPException, Request

current = ContextVar("principal", default="local")
person = ContextVar("member", default="")
pilot_role = ContextVar("pilot_role", default="")
directory = ContextVar("directory", default=None)


def attributed(body):
    return body.model_copy(update={"operator": person.get()}) if person.get() else body


def visible(case):
    if not person.get() or current.get() != "field":
        return True
    return any(
        (case.get(k) or {}).get("assignee_id") == person.get()
        for k in ("dispatch", "handoff")
    )


ROLES = ("engineer", "lead", "field", "viewer")


def require_role(role):
    if current.get() not in ("local", role):
        raise HTTPException(403, "Vai trò không có quyền thực hiện thao tác này")


async def identify(request: Request):
    path = os.getenv("AQUATWIN_ACCESS_FILE")
    if pilot_role.get():
        current.set(pilot_role.get())
    if (not path and not pilot_role.get()) or request.url.path in (
        "/api/health",
        "/api/health/runtime",
        "/",
    ):
        return
    token = request.headers.get("authorization", "").removeprefix("Bearer ")
    keys = {} if pilot_role.get() else json.loads(Path(path).read_text(encoding="utf8"))
    role = pilot_role.get() or next(
        (
            key
            for key in ROLES
            if token and compare_digest(keys[key].encode(), token.encode())
        ),
        None,
    )
    if role is None:
        raise HTTPException(401, "Cần đăng nhập / Sign in required")
    current.set(role)
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.scope[
        "route"
    ].name not in (
        "decision",
        "observe",
        "coordinate_shift",
        "explain_case",
        "mark_read",
        "attach_photo",
        "invite",
        "revoke",
        "renew",
        "query_assistant",
        "subscribe",
        "unsubscribe",
    ):
        require_role("engineer")
