"""Private rehearsal inputs. Store immutable sensor data separately from live replay DTOs."""

import json
from uuid import uuid4

import numpy as np
from fastapi import HTTPException

from backend.app.access import person, unit
from simulation.engine.inp_inspector import read_inp_elements
from simulation.ltown.config import LEAK, NETWORK, SENSORS, STEP, sha
from simulation.ltown.hydraulics import add_leak, network, readings, solve

from .operations import encode, now

COUNT = LEAK["planned_start"] // STEP


def listing(store):
    with store.transaction() as db:
        return [
            json.loads(row[0])
            for row in db.execute(
                """SELECT metadata FROM leak_exercises WHERE team=? AND owner=? AND archived=0
               ORDER BY rowid DESC""",
                (unit.get(), person.get()),
            )
        ]


def archive(store, key):
    with store.transaction(True) as db:
        result = db.execute(
            "UPDATE leak_exercises SET archived=1 WHERE id=? AND team=? AND owner=?",
            (key, unit.get(), person.get()),
        )
        if not result.rowcount:
            raise HTTPException(404, "Không tìm thấy kịch bản")
    return {"archived": True}


def assumptions(meta):
    return {
        "start_time": meta["start_time"],
        "area": meta["area_mm2"] / 1_000_000,
        "position_percent": meta["position_percent"],
    }


def simulate(body):
    # Generate only the pre-isolation interval. No labels enter the score window.
    case = dict(
        LEAK,
        pipe_id=body.pipe_id,
        duration=COUNT * STEP,
        planned_end=COUNT * STEP,
        **assumptions(body.model_dump()),
    )
    leaking, _ = add_leak(network(case["duration"]), case)
    return readings(solve(leaking))[:COUNT]


def create(store, body, slots):
    owner, team = person.get(), unit.get()
    name_key = body.name.casefold()
    versions = store.current_versions()
    geo = read_inp_elements(store.service._network_path(NETWORK))
    if not any(l["type"] == "pipe" and l["id"] == body.pipe_id for l in geo["links"]):
        raise HTTPException(422, "Chọn mã ống có trên L-Town / Unknown L-Town pipe")
    runtime = store.service.runtime_status()
    if (
        runtime["effective_mode"] != "real"
        or not runtime["wntr_available"]
        or runtime["synthetic_data"]
    ):
        raise HTTPException(503, "Cần WNTR thực để tạo kịch bản / Real WNTR required")

    def check(db):
        prior = db.execute(
            """SELECT metadata FROM leak_exercises
            WHERE team=? AND owner=? AND name_key=? AND archived=0""",
            (team, owner, name_key),
        ).fetchone()
        if prior:
            saved = json.loads(prior[0])
            if saved["versions"] == versions and all(
                saved[k] == v for k, v in body.model_dump().items()
            ):
                return saved
            raise HTTPException(409, "Tên đã dùng. Chọn tên khác / Name already used")

    with store.transaction() as db:
        prior = check(db)
        if prior:
            return prior
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "Máy đang mô phỏng. Hãy thử lại sau / Simulation busy")
    try:
        rows = simulate(body)
        if rows.shape != (COUNT, len(SENSORS)) or not np.isfinite(rows).all():
            raise ValueError("Incomplete hydraulic window")
        raw = rows.astype("<f8").tobytes()
    except (RuntimeError, ValueError, KeyError, OSError, ArithmeticError) as exc:
        raise HTTPException(
            503, "WNTR không tạo được đủ mẫu. Chưa lưu / Incomplete simulation"
        ) from exc
    finally:
        slots.release()
    meta = dict(
        body.model_dump(),
        id=uuid4().hex,
        created_at=now(),
        versions=versions,
        checksum=sha(raw),
        count=COUNT,
        step=STEP,
    )
    with store.transaction(True) as db:
        prior = check(db)
        if prior:
            return prior
        db.execute(
            """INSERT INTO leak_exercises
            (id,team,owner,name_key,metadata,observations) VALUES(?,?,?,?,?,?)""",
            (meta["id"], team, owner, name_key, encode(meta), raw),
        )
    return meta


def read(db, key, replay=None):
    # New playback is owner-only. An existing team-visible replay retains its
    # frozen source after archival. The caller already checked replay visibility.
    if replay is None:
        row = db.execute(
            """SELECT metadata, observations FROM leak_exercises
            WHERE id=? AND team=? AND owner=? AND archived=0""",
            (key, unit.get(), person.get()),
        ).fetchone()
    else:
        row = db.execute(
            """SELECT metadata, observations FROM leak_exercises
            WHERE id=? AND team=? AND owner=?""",
            (key, replay["scope_team"], replay["created_by"]),
        ).fetchone()
    if not row:
        raise HTTPException(
            404, "Kịch bản không còn trong thư viện / Scenario unavailable"
        )
    meta, raw = json.loads(row[0]), row[1]
    if (
        len(raw) != COUNT * len(SENSORS) * 8
        or sha(raw) != meta["checksum"]
        or (replay and meta["checksum"] != replay["checksum"])
    ):
        raise HTTPException(409, "Dữ liệu kịch bản không khớp / Scenario data mismatch")
    return meta, np.frombuffer(raw, dtype="<f8").reshape(COUNT, len(SENSORS))
