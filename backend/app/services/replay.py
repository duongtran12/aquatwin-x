"""Server-side, one observation per tick. Labels are never loaded during inference."""
from uuid import uuid4
from zipfile import BadZipFile

import numpy as np
from fastapi import HTTPException

from simulation.ltown.config import LEAK, SENSORS, STEP, VERSIONS, digest, load, sha
from simulation.ltown.detector import WINDOW, alert_starts, features, load_model, score
from simulation.ltown.validate_dataset import FOLDER
from backend.app.access import unit, person
from .operations import encode, now
from . import exercises


def source(mode):
    manifest = load(FOLDER / "manifest.json")
    if (manifest["channels"] != SENSORS or manifest["versions"] != VERSIONS
            or manifest["step_s"] != STEP):
        raise ValueError("Replay input schema mismatch")
    for group in manifest["groups"]:
        if mode == "surge":
            if group["split"] != "test" or not group["surge"]:
                continue
        elif group["split"] != "demo":
            continue
        path = FOLDER / group["file"]
        if path.resolve().parent != FOLDER.resolve() or sha(path.read_bytes()) != group["sha256"]:
            raise ValueError("Replay checksum failed")
        with np.load(path, allow_pickle=False) as archive:
            rows = archive["fault" if mode == "exercise" else "normal"]
        if rows.shape != (group["duration"] // STEP + 1, len(SENSORS)):
            raise ValueError("Missing sensor samples")
        return rows, group["sha256"]
    raise ValueError("No replay available")


def checked_model():
    try:
        model = load_model()
        if model["dataset_hash"] != digest(load(FOLDER / "manifest.json")):
            raise ValueError("Detector dataset mismatch")
        return model
    except (ValueError, OSError, KeyError, TypeError) as exc:
        raise HTTPException(503, "Kiểm tra model L-Town / Check L-Town model") from exc


def inputs(mode):
    try:
        return checked_model(), *source(mode)
    except (ValueError, OSError, KeyError, BadZipFile, TypeError) as exc:
        raise HTTPException(503, "Kiểm tra model và dữ liệu L-Town / Check model and replay files") from exc


def create(store, mode, scenario_id=None):
    if scenario_id:
        model = checked_model()
        with store.transaction() as db:
            meta, rows = exercises.read(db, scenario_id)
        if store.current_versions() != meta["versions"]:
            raise HTTPException(409, "Mạng đã thay đổi. Hãy tạo lại kịch bản / Network changed")
        checksum = meta["checksum"]
    else:
        model, rows, checksum = inputs(mode)
    replay = dict(id=uuid4().hex, mode=mode, scope_team=unit.get(), created_by=person.get(), versions=store.current_versions(), status="new",
                  detected_at=None, score=None, threshold=model["threshold"], window=WINDOW,
                  consecutive=model["consecutive"], model_version=model["model_version"],
                  checksum=checksum, channels=SENSORS, samples=[], step=STEP, created_at=now(),
                  count=min(len(rows), LEAK["planned_start"] // STEP))
    if scenario_id:
        replay["scenario_id"] = scenario_id
        replay["assumptions"] = exercises.assumptions(meta)
    with store.transaction(True) as db:
        db.execute("INSERT INTO operation_replays VALUES(?,?)", (replay["id"], encode(replay)))
    return replay


def advance(store, key, index):
    with store.transaction(True) as db:
        replay = store.get(db, key, replay=True)
        samples = replay["samples"]
        if index < len(samples):
            return replay
        if index != len(samples) or index >= replay["count"] or replay["status"] in ("confirmed","false_alarm"):
            raise HTTPException(409, "Inactive replay or out-of-order sample")
        if replay.get("scenario_id"):
            model = checked_model()
            meta, rows = exercises.read(db, replay["scenario_id"], replay)
            checksum = meta["checksum"]
        else:
            model, rows, checksum = inputs(replay["mode"])
        if (store.current_versions() != replay["versions"] or checksum != replay["checksum"]
                or model["model_version"] != replay["model_version"]):
            raise HTTPException(409, "Replay changed. Restart / Dữ liệu đã đổi, hãy phát lại")
        window = rows[max(0, index-WINDOW+1):index+1]
        x = features(window)
        value = float(score(model, x)) if x is not None else None
        samples.append(dict(time=index*STEP, score=value,
                            values=[float(v) if np.isfinite(v) else None for v in window[-1]],
                            state="missing" if not np.isfinite(window).all() else
                            "warmup" if x is None else "scored"))
        if replay["detected_at"] is None:
            first = next(alert_starts([s["score"] for s in samples], replay["threshold"],
                                      replay["consecutive"]), None)
            if first is not None:
                replay.update(detected_at=first*STEP, score=samples[first]["score"],
                              status="alert", raised_at=now())
        db.execute("UPDATE operation_replays SET payload=? WHERE id=?", (encode(replay), key))
        return replay


def compare_replay(replay, case, observations, store=None):
    stop = case["planned_start"] // STEP
    if replay.get("scenario_id"):
        with store.transaction() as db:
            meta, rows = exercises.read(db, replay["scenario_id"], replay)
        expected = dict(pipe_id=meta["pipe_id"], **exercises.assumptions(meta))
        checksum = meta["checksum"]
        if stop > len(rows) or case.get("origin") or any(case[k] != v for k,v in expected.items()):
            return {"matched": False, "reason": "variant"}
    else:
        if replay["mode"] != "exercise" or any(case[k] != LEAK[k] for k in
                ("pipe_id", "area", "position_percent", "start_time")):
            return {"matched": False, "reason": "variant"}
        rows, checksum = source(replay["mode"])
    if (replay["checksum"] != checksum or stop > len(rows)
            or not np.allclose(rows[:stop], observations[:stop], rtol=1e-7, atol=1e-9)):
        raise ValueError("Pre-isolation replay mismatch / Sai lệch tín hiệu trước cô lập")
    return dict(matched=True, steps=stop, channels=len(SENSORS), rtol=1e-7, atol=1e-9,
                max_abs=float(np.abs(rows[:stop]-observations[:stop]).max()))
