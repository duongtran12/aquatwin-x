"""Runtime telemetry, without polling a billable service."""

import os, time, shutil
from threading import Lock
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException
from backend.app.access import current
from backend.app.dependencies import get_aquatwin_service, get_history_store
from simulation.ltown.config import DATA

router = APIRouter()
stats = {"running": 0, "rejected": 0}
guard = Lock()


def note(kind, value, started=None):
    with guard:
        stats[kind] = dict(
            result=value,
            at=datetime.now(timezone.utc).isoformat(),
            seconds=round(time.monotonic() - started, 2) if started else None,
        )


def compute(fn, *args):
    with guard:
        stats["running"] += 1
    start = time.monotonic()
    result = "error"
    try:
        data = fn(*args)
        result = "ok"
        return data
    finally:
        with guard:
            stats["running"] -= 1
        note("solver", result, start)


@router.get("/admin/status")
def status():
    if current.get() not in ("admin", "local"):
        raise HTTPException(403, "Admin only")
    from simulation.ltown.detector import load_model, MODEL
    from simulation.ltown.config import sha
    import sqlite3
    from contextlib import closing

    with closing(sqlite3.connect(get_history_store().database_path)) as db:
        db.execute(
            "SELECT 1 FROM operation_cases LIMIT 1"
            if db.execute(
                "SELECT 1 FROM sqlite_master WHERE name='operation_cases'"
            ).fetchone()
            else "SELECT 1"
        )
    try:
        load_model()
        model = sha(MODEL.read_bytes())[:12]
    except Exception:
        model = None
    with guard:
        data = dict(stats)
    runtime = get_aquatwin_service().runtime_status()
    return dict(
        **data,
        db="ok",
        model=model,
        engine=runtime.get("wntr_version")
        if runtime["effective_mode"] == "real"
        else None,
        gemini_enabled=os.getenv("AQUATWIN_GEMINI_ENABLED") == "1"
        and os.path.isfile(os.getenv("AQUATWIN_GEMINI_FILE", "")),
        disk_mb=shutil.disk_usage(DATA).free // 1048576,
        worker="disabled",
        checked=datetime.now(timezone.utc).isoformat(),
    )
