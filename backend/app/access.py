"""Role tokens for the isolated L-Town rehearsal deployment."""
from contextvars import ContextVar
from hmac import compare_digest
import json
import os
from pathlib import Path

from fastapi import HTTPException, Request

current = ContextVar("principal", default="local")
ROLES = ("engineer", "lead", "field", "viewer")


def require_role(role):
    if current.get() not in ("local", role):
        raise HTTPException(403, "Vai trò không có quyền thực hiện thao tác này")


async def identify(request: Request):
    path = os.getenv("AQUATWIN_ACCESS_FILE")
    if not path or request.url.path in ("/api/health", "/api/health/runtime", "/"):
        return
    token = request.headers.get("authorization","").removeprefix("Bearer ")
    keys = json.loads(Path(path).read_text(encoding="utf8"))
    role = next((key for key in ROLES if token and compare_digest(keys[key].encode(),token.encode())),None)
    if role is None:
        raise HTTPException(401, "Cần đăng nhập / Sign in required")
    current.set(role)
    if request.method not in ("GET","HEAD","OPTIONS") and request.scope["route"].name not in (
        "decision", "observe", "coordinate_shift", "explain_case", "mark_read", "attach_photo"
    ):
        require_role("engineer")
