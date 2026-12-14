from fastapi import APIRouter, Depends, HTTPException, Response
import json
import zlib
from uuid import uuid4

from backend.app.dependencies import get_aquatwin_service, get_history_store
from backend.app.schemas.operations import CaseEdit, CaseInput, Revision, Verification, ReplayInput, Tick
from backend.app.services import replay
from simulation.engine.isolation import SupplyGraph, find_isolation
from simulation.ltown.config import NETWORK
from simulation.ltown.hydraulics import network
from backend.app.services.operations import Operations, encode, now
from simulation.ltown.impact import calculate

router = APIRouter(tags=["L-Town operations"])


def operations(history=Depends(get_history_store), service=Depends(get_aquatwin_service)):
    return Operations(history, service)


@router.post("/cases")
def create_case(body: CaseInput, store=Depends(operations)):
    with store.transaction(True) as db:
        return store.create(db, body)


@router.post("/replays")
def start_replay(body: ReplayInput, store=Depends(operations)):
    return replay.create(store, body.mode)


@router.get("/replays/{key}")
def load_replay(key: str, store=Depends(operations)):
    with store.transaction() as db:
        return store.get(db, key, replay=True)


@router.post("/replays/{key}/tick")
def next_sample(key: str, body: Tick, store=Depends(operations)):
    return replay.advance(store, key, body.index)


@router.patch("/cases/{key}")
def edit_case(key: str, body: CaseEdit, store=Depends(operations)):
    return store.edit(key, body)


@router.get("/cases")
def list_cases(store=Depends(operations)):
    with store.transaction() as db:
        return [store.get(db, row["id"]) for row in db.execute(
            "SELECT id FROM operation_cases ORDER BY rowid DESC LIMIT 100")]


@router.get("/cases/{key}")
def read_case(key: str, store=Depends(operations)):
    with store.transaction() as db:
        return store.get(db, key)


@router.post("/alerts/{key}/verification")
def verify(key: str, body: Verification, store=Depends(operations)):
    return store.verify(key, body)


@router.post("/cases/{key}/isolation")
def isolate(key: str, body: Revision, store=Depends(operations)):
    with store.transaction() as db:
        case = store.get(db, key)
    store.check(case, body.revision)
    net = network(case["duration"])
    registry = store.service._valve_registry(NETWORK)
    states = {valve: "stuck_open" for valve in case["unavailable"]}
    result = find_isolation(SupplyGraph.from_network(net), registry, [case["pipe_id"]], states)
    for action in result["actions"]:
        action.update(close_at=case["planned_start"], reopen_at=case["planned_end"])
    with store.transaction(True) as db:
        case = store.get(db, key)
        store.check(case, body.revision)
        case.update(isolation=result, state="isolated_plan" if result["feasible"] else "blocked",
                    plan_id=None)
        return store.save(db, case)


@router.post("/cases/{key}/plans")
def simulate(key: str, body: Revision, store=Depends(operations)):
    with store.transaction() as db:
        case = store.get(db, key)
    store.check(case, body.revision)
    if case["state"] != "isolated_plan" or not case["isolation"]["feasible"]:
        raise HTTPException(409, "Check isolation first")
    runtime = store.service.runtime_status()
    if runtime["effective_mode"] != "real" or not runtime["wntr_available"] or runtime["synthetic_data"]:
        raise HTTPException(503, "Real WNTR required")
    summary, phases, geometry, observations = calculate(case)
    if case["alert"]:
        with store.transaction() as db:
            original = store.get(db, case["alert"]["id"], replay=True)
        summary["replay"] = replay.compare_replay(original, case, observations)
    run_id = uuid4().hex
    summary.update(runtime=runtime, run_id=run_id, versions=case["versions"], case_id=key,
                   case_revision=case["revision"], actions=case["isolation"]["actions"])
    rows = [(run_id, name, f["time_seconds"], zlib.compress(encode(f).encode(), 2))
            for name, frames in phases.items() for f in frames]
    rows.append((run_id, "geometry", 0, zlib.compress(encode(geometry).encode())))
    summary["archive_bytes"] = sum(len(row[3]) for row in rows)
    with store.transaction(True) as db:
        store.check(store.get(db, key), body.revision)
        db.executemany("INSERT INTO operation_frames VALUES(?,?,?,?)", rows)
        db.execute("""INSERT INTO run_history
            (run_id,run_type,network_id,pipe_id,runtime_mode,created_at,summary_json,result_json)
            VALUES(?,?,?,?,?,?,?,?)""", (run_id, "operation", NETWORK, case["pipe_id"], "real", now(),
            encode({"action_count":len(summary["actions"])}), encode(summary)))
        case.update(plan_id=run_id, state="simulated")
        return store.save(db, case)


@router.get("/plans/{key}/impact")
def impact(key: str, phase: str = "plan", seconds: int | None = None, store=Depends(operations)):
    with store.transaction() as db:
        if seconds is None:
            row = db.execute("SELECT result_json FROM run_history WHERE run_id=? AND run_type='operation'",
                             (key,)).fetchone()
            if not row:
                raise HTTPException(404, "Plan not found")
            return json.loads(row[0])
        frame = db.execute("SELECT frame FROM operation_frames WHERE run_id=? AND phase=? AND seconds=?",
                           (key, phase, seconds)).fetchone()
        if not frame:
            raise HTTPException(404, "No observation for this timestamp")
        return Response(zlib.decompress(frame[0]), media_type="application/json")
