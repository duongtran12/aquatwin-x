from typing import Literal
from datetime import date
from fastapi import Query, APIRouter, Depends, HTTPException, Response, File, Form, UploadFile
import json
import zlib
from threading import BoundedSemaphore, Lock
from concurrent.futures import Future
from functools import lru_cache
from uuid import uuid4

from backend.app.dependencies import get_aquatwin_service, get_history_store
from backend.app.schemas.operations import Confirmation, CaseEdit, CaseInput, Revision, Verification, ReplayInput, Tick, Compare, Choice
from backend.app.schemas.operations import LeakExercise
from backend.app.services import exercises, replay, explanation, insights, evidence
from backend.app.services import workflow
from backend.app.services import field, shift, investigations, surveys, point_work, referrals, amend, zones, offline
from backend.app.services import reports, documents, assistant
from backend.app.access import attributed, visible, person, current, require_role
from fastapi.responses import StreamingResponse
from simulation.ltown.options import isolate_case, rank, search
from simulation.ltown.config import NETWORK
from backend.app.services.operations import Operations, encode, now
from simulation.ltown.impact import calculate
from contextlib import closing
import sqlite3
from simulation.ltown.config import DATA

router = APIRouter(tags=["L-Town operations"])


def operations(history=Depends(get_history_store), service=Depends(get_aquatwin_service)):
    return Operations(history, service)


@router.post("/investigations/{key}/confirm")
def confirm_leak(key:str,body:Confirmation,store=Depends(operations)):
    if person.get():
        body=body.model_copy(update={"verified_by":person.get()})
    return investigations.confirm(store,key,body)


@router.post("/investigations/{key}/surveys")
def assign_survey(key:str,body:surveys.Assignment,store=Depends(operations)):
    return surveys.assign(store,key,body)


@router.get("/surveys/{key}")
def show_survey(key:str,store=Depends(operations)):
    with store.transaction() as db:
        return surveys.lookup(db,key)[1]


@router.post("/surveys/{key}")
def survey_reply(key:str,body:surveys.Answer,store=Depends(operations)):
    return surveys.answer(store,key,body)


@router.get("/surveys/{key}/image")
def survey_image(key:str,store=Depends(operations)):
    with store.transaction() as db:
        surveys.lookup(db,key)
        row=db.execute("SELECT image FROM survey_images WHERE id=?",(key,)).fetchone()
        if not row:
            raise HTTPException(404)
        return Response(row[0],media_type="image/jpeg",headers={"Cache-Control":"private,no-store"})


@router.post("/investigations")
def take_report(body: investigations.Intake, store=Depends(operations)):
    return investigations.create(store,body)


@router.get("/investigations")
def open_reports(store=Depends(operations)):
    with store.transaction() as db:
        return [{k:item[k] for k in ("id","location","created_at","state","owner")}
                for item in investigations.listing(db) if item["state"] in ("unlocated","investigating")]


@router.get("/investigations/{key}")
def report_detail(key:str,store=Depends(operations)):
    with store.transaction() as db:
        return investigations.read(db,key)


@router.post("/investigations/{key}")
def update_report(key:str,body:investigations.Update,store=Depends(operations)):
    return investigations.update(store,key,body)


@router.get("/work-items/review")
def review_unassigned(store=Depends(operations)):
    from backend.app.services.work_audit import review
    return review(store)


@router.get("/work-items")
def work_items(bucket: Literal["mine","waiting","done"]="mine", query: str="", kind: str="",
               day: str="", cursor: int=Query(0,ge=0), limit: int=Query(20,ge=1,le=100),
               store=Depends(operations)):
    return shift.queue(store,bucket,query,kind,day,cursor,limit)


@router.post("/cases/{key}/coordination")
def coordinate_shift(key: str, body: shift.Coordination, store=Depends(operations)):
    body = attributed(body)
    return shift.coordinate(store,key,body)


@router.get("/emergencies/{key}")
def emergency_detail(key:str,store=Depends(operations)):
    with store.transaction() as db:
        return referrals.get(db,key)


@router.post("/emergencies/{key}")
def emergency_followup(key:str,body:referrals.FollowUp,store=Depends(operations)):
    return referrals.advance(store,key,body)


@router.post("/emergencies")
def forward_emergency(body: shift.Emergency, store=Depends(operations)):
    body = attributed(body)
    return shift.urgent(store,body)


@router.get("/zones")
def zone_catalog(store=Depends(operations)):
    return zones.describe(store)


@router.post("/zones/preview")
def zone_preview(body: zones.Catalog,store=Depends(operations)):
    return zones.preview(store,body)


@router.post("/zones/activate")
def zone_activate(body: zones.Activation,store=Depends(operations)):
    return zones.activate(store,body)


@router.post("/cases")
def create_case(body: CaseInput, store=Depends(operations)):
    with store.transaction(True) as db:
        if person.get() and body.type=="leak":
            body=body.model_copy(update={"verified_by":person.get()})
        return store.create(db, body)


@router.get("/replays/scenarios")
def list_exercises(store=Depends(operations)):
    require_role("engineer")
    return exercises.listing(store)


@router.post("/replays/scenarios")
def save_exercise(body: LeakExercise, store=Depends(operations)):
    return exercises.create(store, body, slots)


@router.delete("/replays/scenarios/{key}")
def archive_exercise(key: str, store=Depends(operations)):
    return exercises.archive(store, key)


@router.post("/replays")
def start_replay(body: ReplayInput, store=Depends(operations)):
    return replay.create(store, body.mode, body.scenario_id)


@router.get("/replays/{key}")
def load_replay(key: str, store=Depends(operations)):
    with store.transaction() as db:
        return store.get(db, key, replay=True)


@router.post("/replays/{key}/tick")
def next_sample(key: str, body: Tick, store=Depends(operations)):
    return replay.advance(store, key, body.index)


@router.patch("/cases/{key}")
def edit_case(key: str, body: CaseEdit, store=Depends(operations)):
    if person.get() and body.type=="leak":
        body=body.model_copy(update={"verified_by":person.get()})
    return store.edit(key, body)


@router.get("/cases")
def list_cases(store=Depends(operations)):
    with store.transaction() as db:
        return [c for (raw,) in db.execute("SELECT payload FROM operation_cases ORDER BY rowid DESC") if visible(c := json.loads(raw))]


@router.get("/cases/{key}")
def read_case(key: str, store=Depends(operations)):
    from backend.app.services.calendar import inspect
    with store.transaction() as db:
        case=store.get(db,key)
        conflicts=inspect(db,case)
        return {**case,"conflicts":conflicts} if conflicts else case


@router.get("/cases/{key}/conflicts")
def conflicts(key:str,store=Depends(operations)):
    from backend.app.services.calendar import inspect
    with store.transaction() as db:
        return inspect(db,store.get(db,key))


@router.post("/alerts/{key}/verification")
def verify(key: str, body: Verification, store=Depends(operations)):
    body = attributed(body)
    return store.verify(key, body)


@router.post("/cases/{key}/isolation")
def isolate(key: str, body: Revision, store=Depends(operations)):
    with store.transaction() as db:
        case = store.get(db, key)
    store.check(case, body.revision)
    result = isolate_case(case, store.service._valve_registry(NETWORK))
    with store.transaction(True) as db:
        store.check(store.get(db, key), body.revision)
        case.update(state="isolated_plan" if result["feasible"] else "blocked",
                    plan_id=None, options=[], rejected=[])
        return store.save(db, case)


@router.post("/cases/{key}/plans")
def simulate(key: str, body: Revision, store=Depends(operations)):
    with store.transaction() as db:
        case = store.get(db, key)
    store.check(case, body.revision)
    if case["state"] != "isolated_plan" or not case["isolation"]["feasible"]:
        raise HTTPException(409, "Check isolation first")
    token=(str(store.path),key,body.revision,person.get(),current.get())
    with pending_lock:
        future=pending.get(token)
        if future is None:
            future=pending[token]=Future()
            winner=True
        else:
            winner=False
    if not winner:
        return future.result()
    try:
        result=simulate_once(store,key,body,case)
        future.set_result(result)
        return result
    except Exception as error:
        future.set_exception(error)
        raise
    finally:
        with pending_lock:
            pending.pop(token,None)


pending_lock=Lock()
pending={}


def simulate_once(store,key,body,case):
    summary, rows = compute(store, case)
    case.update(plan_id=summary["run_id"], state="simulated", options=[rank(summary, case)])
    with store.transaction(True) as db:
        store.check(store.get(db, key), body.revision)
        archive(db, case, summary, rows)
        return store.save(db, case)


slots = BoundedSemaphore(2)


def compute(store, case):
    from backend.app.services import monitor
    if not slots.acquire(blocking=False):
        with monitor.guard:
            monitor.stats["rejected"]+=1
        raise HTTPException(429, "Đang tính hai ca. Thử lại sau 10 giây.", headers={"Retry-After":"10"})
    try:
        return monitor.compute(compute_once,store,case)
    finally:
        slots.release()


def compute_once(store, case):
    key = case["id"]
    runtime = store.service.runtime_status()
    if runtime["effective_mode"] != "real" or not runtime["wntr_available"] or runtime["synthetic_data"]:
        raise HTTPException(503, "Real WNTR required")
    summary, phases, geometry, observations = calculate(case)
    if case["alert"]:
        with store.transaction() as db:
            original = store.get(db, case["alert"]["id"], replay=True)
        summary["replay"] = replay.compare_replay(original, case, observations, store)
    run_id = uuid4().hex
    summary.update(runtime=runtime, run_id=run_id, versions=case["versions"], case_id=key,
                   case_revision=case["revision"], actions=case["isolation"]["actions"])
    rows = [(run_id, name, f["time_seconds"], zlib.compress(encode(f).encode(), 2))
            for name, frames in phases.items() for f in frames]
    rows.append((run_id, "geometry", 0, zlib.compress(encode(geometry).encode())))
    rows.append((run_id, "inputs", 0, zlib.compress(encode(reports.inputs(store, case)).encode())))
    summary["archive_bytes"] = sum(len(row[3]) for row in rows)
    return summary, rows


def archive(db, case, summary, rows):
    db.executemany("INSERT INTO operation_frames VALUES(?,?,?,?)", rows)
    db.execute("""INSERT INTO run_history
        (run_id,run_type,network_id,pipe_id,runtime_mode,created_at,summary_json,result_json)
        VALUES(?,?,?,?,?,?,?,?)""", (summary["run_id"], "operation", NETWORK, case["pipe_id"], "real", now(),
        encode({"action_count":len(summary["actions"])}), encode(summary)))


def select_option(case, plan_id):
    option = next((o for o in case["options"] if o["plan_id"] == plan_id), None)
    if not option or option["reason"]:
        raise HTTPException(409, "Phương án bị loại hoặc đã thay đổi")
    for field in ("plan_id", "planned_start", "planned_end", "isolation", "open_links"):
        case[field] = option[field]


@router.post("/cases/{key}/choice")
def choose(key: str, body: Choice, store=Depends(operations)):
    with store.transaction(True) as db:
        case = store.get(db, key)
        store.check(case, body.revision)
        if case["state"] != "simulated":
            raise HTTPException(409, "Cần mô phỏng lại")
        select_option(case, body.plan_id)
        return store.save(db, case)


@router.post("/cases/{key}/compare")
def compare(key: str, body: Compare, store=Depends(operations)):
    with store.transaction() as db:
        case = store.get(db, key)
    store.check(case, body.revision)
    if case["state"] != "simulated" or not case.get("options"):
        raise HTTPException(409, "Cần mô phỏng lại")
    registry = store.service._valve_registry(NETWORK)
    pending = []
    case["rejected"] = [v for v in case.get("rejected",[]) if v.get("reason")=="path"][-10:]
    base = case["options"][0]
    start = case.get("original_start", base["planned_start"])
    case["original_start"] = start
    duration = case["planned_end"] - case["planned_start"]

    def evaluate(at, opened, manual=None):
        row = dict(case, planned_start=at, planned_end=at + duration)
        try:
            iso = isolate_case(row, registry, opened, manual)
            if not iso["feasible"]:
                rejected={"reason":"path", "path":iso["remaining_path"], "opened":sorted(opened),"at":at}
                if rejected not in case["rejected"]:
                    case["rejected"].append(rejected)
                return None
            for prior in case["options"]:
                if (prior["planned_start"] == at and prior["open_links"] == row["open_links"]
                        and prior["isolation"]["actions"] == iso["actions"]):
                    return prior["score"] if not prior["reason"] else None
            summary, rows = compute(store, row)
        except (ValueError, RuntimeError) as exc:
            case["rejected"].append({"reason":"invalid", "detail":str(exc)})
            return None
        option = rank(summary, row)
        case["options"].append(option)
        pending.append((summary, rows))
        return option["score"] if not option["reason"] else None

    if body.manual is not None:
        evaluate(case["planned_start"], body.opened, body.manual)
    else:
        case["search"] = search(dict(case, planned_start=start, planned_end=start+duration),
                                body.alternate_start, evaluate)
    with store.transaction(True) as db:
        store.check(store.get(db, key), body.revision)
        for summary, rows in pending:
            archive(db, case, summary, rows)
        return store.save(db, case)


@router.post("/cases/{key}/offline")
def offline_reading(key: str, body: offline.Pending, store=Depends(operations)):
    return offline.submit(store,key,body)


@router.post("/cases/{key}/field")
def observe(key: str, body: field.Observation, store=Depends(operations)):
    body = attributed(body)
    require_role("lead" if body.action in ("close","recheck") else "field")
    return field.record(store, key, body)


@router.get("/point-jobs/{key}")
def point_detail(key:str,store=Depends(operations)):
    with store.transaction() as db:
        return point_work.detail(*point_work.lookup(db,key))


@router.post("/point-jobs/{key}")
def point_reply(key:str,body:point_work.Reply,store=Depends(operations)):
    return point_work.reply(store,key,body)


@router.get("/me/inbox")
@router.get("/inbox")
def inbox(store=Depends(operations)):
    return point_work.messages(store) + surveys.messages(store) + evidence.inbox(store)


@router.post("/inbox/{message}/read")
def mark_read(message: str, store=Depends(operations)):
    if message.startswith("point-"):
        return point_work.mark(store,message)
    if message.startswith("survey-"):
        return surveys.mark(store,message[7:])
    return evidence.mark_read(store,message)


@router.post("/cases/{key}/photos")
def attach_photo(key: str, event: str = Form(...), checksum: str = Form(...),
                 kind: Literal["before","after","meter"] = Form(...),
                 photo: UploadFile = File(...), store=Depends(operations)):
    require_role("field")
    return evidence.attach(store,key,event,checksum,kind,photo.file.read(evidence.LIMIT+1))


@router.get("/cases/{key}/photos")
def list_photos(key: str, store=Depends(operations)):
    return evidence.images(store,key)


@router.get("/cases/{key}/photos/{image_id}")
def get_photo(key: str, image_id: str, thumbnail: bool=False, store=Depends(operations)):
    return Response(evidence.images(store,key,image_id,thumbnail),media_type="image/jpeg",
                    headers={"Cache-Control":"private, no-store"})


@router.post("/cases/{key}/changes")
def amend_case(key:str,body:amend.Change,store=Depends(operations)):
    return amend.change(store,key,body)


@router.post("/cases/{key}/decision")
def decision(key: str, body: workflow.Decision, store=Depends(operations)):
    body = attributed(body)
    require_role("engineer" if body.action == "submit" else "lead")
    return workflow.decide(store, key, body)


@router.get("/cases/{key}/documents/{kind}")
def document(key: str, kind: str, store=Depends(operations)):
    if kind not in ("work", "notice"):
        raise HTTPException(404)
    with store.transaction() as db:
        case = store.get(db, key)
    return Response(workflow.document(case, kind), media_type="text/plain",
                    headers={"Content-Disposition": f'attachment; filename="{kind}-{key}.txt"'})


@router.get("/cases/{key}/report")
def export_report(key: str, revision: int, format: str="json", store=Depends(operations)):
    report = reports.report(store, key, revision)
    if format=="xlsx":return documents.workbook(report)
    if format == "csv":
        return StreamingResponse(reports.node_csv(store, report), media_type="text/csv")
    return report


def example_reader():
    import os
    if os.getenv("AQUATWIN_BLIND") == "1":
        raise HTTPException(403,"Đang thử mù. Tạm ẩn ca có đáp án.")
    path = DATA / "ltown-examples.db"
    if not path.is_file():
        raise HTTPException(503, "Chưa dựng ca mẫu / Examples not installed")
    return closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True))


@router.get("/examples")
def examples():
    with example_reader() as db:
        rows = db.execute("SELECT payload FROM operation_cases ORDER BY rowid")
        items = [dict(json.loads(row[0]), example=True) for row in rows]
        for case in items:
            if case.get("alert"):
                record = db.execute("SELECT payload FROM operation_replays WHERE id=?",
                                    (case["alert"]["id"],)).fetchone()
                if record:
                    replay_data = json.loads(record[0])
                    case["signal"] = {k: replay_data[k] for k in ("samples", "channels")}
        return items


@router.get("/insights")
def case_insights(source: Literal["example","exercise","legacy"], start: date | None = None,
                  end: date | None = None, kind: str = "", pipe: str = "", status: str = "",
                  network: str = NETWORK, store=Depends(operations)):
    if start and end and end < start:
        raise HTTPException(422, "Khoảng ngày không hợp lệ / Invalid date range")
    examples = source == "example"
    with (example_reader() if examples else store.transaction()) as db:
        db.execute("BEGIN")
        return insights.summarize(db, examples=examples, source=source, start=start, end=end,
                                  kind=kind, pipe=pipe.strip(), status=status, network=network)


@router.post("/cases/{key}/explain")
def explain_case(key: str, body: explanation.Question, store=Depends(operations)):
    with (example_reader() if body.example else store.transaction()) as db:
        db.row_factory = sqlite3.Row
        case = store.get(db, key)
        subject, facts = explanation.explain(db, case, body)
    return explanation.answer(subject, facts, body)


@router.get("/examples/{key}/impact")
def example_impact(key: str, phase: str = "plan", seconds: int | None = None):
    with example_reader() as db:
        if seconds is not None:
            if phase not in ("baseline", "failure", "plan", "geometry"):
                raise HTTPException(404, "Unknown phase")
            return workflow.get_frame(db, key, phase, seconds)
        row = db.execute("SELECT result_json FROM run_history WHERE run_id=? AND run_type='operation'",
                         (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Plan not found")
        return json.loads(row[0])


@lru_cache(maxsize=64)
def cached_frame(database, key, phase, seconds):
    # Each immutable plan has its own UUID, including after edits to the same case.
    import sqlite3
    from contextlib import closing
    with closing(sqlite3.connect(database)) as db:
        row = db.execute("SELECT frame FROM operation_frames WHERE run_id=? AND phase=? AND seconds=?",
                         (key, phase, seconds)).fetchone()
    if not row:
        raise HTTPException(404, "No observation for this timestamp")
    return zlib.decompress(row[0])


@router.get("/plans/{key}/impact")
def impact(key: str, phase: str = "plan", seconds: int | None = None, store=Depends(operations)):
    if person.get() or current.get() in ("viewer", "admin"):
        if not any(key==c.get("plan_id") or any(o["plan_id"]==key for o in c.get("options",[])) for c in list_cases(store)):
            raise HTTPException(403,"Private plan")
    if seconds is not None:
        if phase not in ("baseline","failure","plan","geometry"):
            raise HTTPException(404, "Unknown phase")
        return Response(cached_frame(store.path,key,phase,seconds), media_type="application/json")
    with store.transaction() as db:
        row = db.execute("SELECT result_json FROM run_history WHERE run_id=? AND run_type='operation'",
                         (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Plan not found")
        return json.loads(row[0])


@router.get("/cases/{key}/documents")
def catalog(key:str,store=Depends(operations)):
    return documents.catalog(store,key)

@router.get("/documents/{identifier}")
def document_pdf(identifier:str,metadata:bool=False,store=Depends(operations)):
    return documents.read(store,identifier,metadata)

@router.post("/assistant/query")
def query_assistant(body:assistant.Query,store=Depends(operations)):
    with (example_reader() if body.example and body.mode!="help" else store.transaction()) as db:
        db.row_factory=sqlite3.Row
        db.execute("BEGIN")
        return assistant.answer(db,store,body)

