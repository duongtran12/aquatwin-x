"""One independently versioned normal operating day for the pinned L-Town model."""

from threading import Lock
import json, sqlite3, zlib, time
from contextlib import closing
from fastapi import APIRouter, HTTPException, Response
from simulation.ltown.config import versions, STEP, digest
from simulation.ltown.impact import frames_for
from simulation.ltown.hydraulics import network, solve
from backend.app.dependencies import get_aquatwin_service, get_history_store
from .monitor import note

router = APIRouter()
guard = Lock()
DAY = 86400


def identity(service):
    rt = service.runtime_status()
    if (
        rt["effective_mode"] != "real"
        or rt["synthetic_data"]
        or not rt["wntr_available"]
    ):
        raise ValueError("WNTR unavailable")
    return dict(
        **versions(service),
        wntr=rt["wntr_version"],
        step=STEP,
        duration=DAY,
        demand=1.0,
        pattern_start=0,
        format=1,
    )


def prepare(service=None, path=None):
    service = service or get_aquatwin_service()
    path = path or get_history_store().database_path
    started = time.monotonic()
    with guard, closing(sqlite3.connect(path, timeout=20)) as db:
        stamp = identity(service)
        token = digest(stamp)
        db.execute(
            "CREATE TABLE IF NOT EXISTS normal_frames(token TEXT, tick INTEGER, payload BLOB, PRIMARY KEY(token,tick))"
        )
        if (
            db.execute(
                "SELECT count(*) FROM normal_frames WHERE token=?", (token,)
            ).fetchone()[0]
            == DAY // STEP + 1
        ):
            note("baseline", "cache", started)
            return token, stamp
        model = network(DAY)
        nodes = dict(model.junctions())
        rows = frames_for(
            model,
            solve(model),
            nodes,
            dict(planned_start=DAY + 1, planned_end=DAY + 2),
            None,
            {},
        )
        if any(f["counts"].get("unknown") or not f["flow_m3_s"] for f in rows):
            raise ValueError("Missing baseline observations")
        if stamp != identity(service):
            raise ValueError("Network changed")
        with db:
            db.execute("DELETE FROM normal_frames")
            db.executemany(
                "INSERT INTO normal_frames VALUES(?,?,?)",
                (
                    (
                        token,
                        f["time_seconds"],
                        zlib.compress(
                            json.dumps(
                                f, allow_nan=False, separators=(",", ":")
                            ).encode(),
                            2,
                        ),
                    )
                    for f in rows
                ),
            )
        note("baseline", "ok", started)
        return token, stamp


def warm():
    try:
        prepare()
    except Exception as exc:
        note("baseline", type(exc).__name__)


@router.get("/normal")
def normal(seconds: int = 0):
    if seconds < 0 or seconds > DAY or seconds % STEP:
        raise HTTPException(422, "Invalid tick")
    try:
        token, stamp = prepare()
        with closing(sqlite3.connect(get_history_store().database_path)) as db:
            blob = db.execute(
                "SELECT payload FROM normal_frames WHERE token=? AND tick=?",
                (token, seconds),
            ).fetchone()[0]
        return Response(
            b'{"source":"inp","simulation_only":true,"versions":'
            + json.dumps(stamp).encode()
            + b',"frame":'
            + zlib.decompress(blob)
            + b"}",
            media_type="application/json",
        )
    except Exception as exc:
        note("baseline", type(exc).__name__)
        raise HTTPException(
            503, "WNTR · Không có kết quả nền hợp lệ / Baseline unavailable"
        ) from exc
