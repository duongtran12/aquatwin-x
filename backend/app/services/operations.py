"""Transactional snapshots of L-Town operations, alongside the existing run history."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
import json
import sqlite3
from uuid import uuid4

from fastapi import HTTPException
from backend.app.access import current, person, visible, signal_visible, unit
from backend.app.services import evidence

from backend.app.schemas.operations import CaseInput
from simulation.ltown.config import LEAK, NETWORK, digest, versions


def now():
    return datetime.now(timezone.utc).isoformat()


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


class Operations:
    def __init__(self, history, service):
        self.path = history.database_path
        self.service = service
        with self.transaction() as db:
            evidence.initialize(db)
            db.execute("""CREATE TABLE IF NOT EXISTS operation_urgent (
                request_id TEXT PRIMARY KEY, payload TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS operation_cases (
                id TEXT PRIMARY KEY, request_id TEXT UNIQUE, fingerprint TEXT, alert_id TEXT UNIQUE,
                revision INTEGER NOT NULL, payload TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS operation_events (
                case_id TEXT, revision INTEGER, snapshot TEXT NOT NULL,
                PRIMARY KEY(case_id,revision))""")
            db.execute("""CREATE TABLE IF NOT EXISTS operation_replays (
                id TEXT PRIMARY KEY, payload TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS operation_frames (
                run_id TEXT, phase TEXT, seconds INTEGER, frame BLOB NOT NULL,
                PRIMARY KEY(run_id,phase,seconds))""")
            from .work_audit import migrate
            migrate(db)
            from .investigations import initialize
            initialize(db)

    @contextmanager
    def transaction(self, write=False):
        with closing(sqlite3.connect(self.path, timeout=10)) as db, db:
            db.row_factory = sqlite3.Row
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db

    def current_versions(self):
        return versions(self.service)

    def validate(self, body):
        registry = self.service._valve_registry(NETWORK)
        if not set(body.unavailable + body.standby) <= {v.valve_id for v in registry.valves}:
            raise HTTPException(422, "Unknown valve")
        from simulation.engine.inp_inspector import read_inp_elements
        geo = read_inp_elements(self.service._network_path(NETWORK))
        links = geo["links"]
        if not set(body.priority) <= {n["id"] for n in geo["nodes"] if n["type"] == "junction"}:
            raise HTTPException(422, "Mã nút ưu tiên không hợp lệ")
        standby = [registry.get(v).link_id for v in body.standby]
        if (len(set(standby)) != len(standby) or body.pipe_id in standby
                or set(body.standby).intersection(body.unavailable)):
            raise HTTPException(422, "Kiểm tra van liên thông")
        if not any(l["id"] == body.pipe_id and l["type"] == "pipe" for l in links):
            raise HTTPException(422, "Unknown pipe")
        return self.current_versions()

    def check(self, case, revision, workflow=False, coordination=False):
        if not coordination and (case.get("handoff") or case.get("needs_reconciliation")):
            raise HTTPException(409, "Chờ nhận ca hoặc xác minh trạng thái van")
        if not workflow and case["state"] not in ("draft", "blocked", "isolated_plan", "simulated", "returned"):
            raise HTTPException(409, "Phiên bản đang khóa")
        if case["revision"] != revision or case["versions"] != self.current_versions():
            raise HTTPException(409, "Case, network or valves changed. Reload before continuing.")

    def save(self, db, case):
        case["actor"] = current.get()
        if person.get():
            case.setdefault("author", person.get())
            case["updated_by"] = person.get()
        case["revision"] += 1
        case["updated_at"] = now()
        snapshot = encode(case)
        db.execute("UPDATE operation_cases SET revision=?, payload=? WHERE id=?",
                   (case["revision"], snapshot, case["id"]))
        db.execute("INSERT INTO operation_events VALUES(?,?,?)", (case["id"], case["revision"], snapshot))
        if self.path.name != "ltown-examples.db":
            evidence.changed(db,case)
            from .documents import capture
            capture(db,case)
        return case

    def create(self, db, body, alert=None):
        fingerprint = digest(body.model_dump(exclude={"origin"} if not body.origin else set()))
        previous = db.execute("SELECT * FROM operation_cases WHERE request_id=?", (body.request_id,)).fetchone()
        if previous:
            existing = self.get(db, previous["id"])
            if previous["fingerprint"] != fingerprint:
                raise HTTPException(409, "Request already used for another case")
            return existing
        if not alert and body.request_id.startswith("alert:"):
            raise HTTPException(422, "Reserved request id")
        case = {**body.model_dump(), "id": uuid4().hex, "revision": 0, "versions": self.validate(body),
                "state": "draft", "scope_team": unit.get(), "alert": alert, "created_at": now(), "source": "exercise",
                "verified_at": now() if body.type == "leak" else None}
        db.execute("INSERT INTO operation_cases VALUES(?,?,?,?,0,'{}')",
                   (case["id"], body.request_id, fingerprint, alert["id"] if alert else None))
        return self.save(db, case)

    def edit(self, case_id, body):
        with self.transaction(True) as db:
            case = self.get(db, case_id)
            self.check(case, body.revision)
            if case["type"] != body.type or case["request_id"] != body.request_id:
                raise HTTPException(409, "Case identity changed")
            if case["alert"] and body.pipe_id != case["pipe_id"]:
                raise HTTPException(409, "Verified pipe changed")
            if case["alert"] and body.origin:
                raise HTTPException(422, "Giữ nguyên giờ của chuỗi phát lại")
            if case["alert"] and body.planned_start < case["alert"]["detected_at"]:
                raise HTTPException(422, "Không thể đóng van trước cảnh báo")
            self.validate(body)
            case.update(body.model_dump(exclude={"revision"}))
            case.update(state="draft", isolation=None, plan_id=None, options=[], rejected=[])
            case.pop("search", None)
            case.pop("original_start", None)
            return self.save(db, case)

    @staticmethod
    def get(db, key, replay=False):
        table = "operation_replays" if replay else "operation_cases"
        row = db.execute(f"SELECT payload FROM {table} WHERE id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Record not found")
        result = json.loads(row["payload"])
        if not (signal_visible(result) if replay else visible(result)):
            source = db.execute("PRAGMA database_list").fetchone()[2]
            if not source.endswith("ltown-examples.db"):
                raise HTTPException(403, "Phiếu chưa được giao cho bạn")
        return result

    def verify(self, key, body):
        with self.transaction(True) as db:
            alert = self.get(db, key, replay=True)
            if alert.get("investigation_id"):
                raise HTTPException(409, "Hãy xử lý trong tin đang xác minh")
            if alert.get("detected_at") is None:
                raise HTTPException(409, "No alert to verify")
            if alert["status"] in ("confirmed", "false_alarm"):
                if body.model_dump(mode="json", exclude_none=True) != {k:v for k,v in alert["verification"].items() if v is not None}:
                    raise HTTPException(409, "Already verified")
                return self.get(db, alert["case_id"]) if alert.get("case_id") else alert
            if alert["versions"] != self.current_versions():
                raise HTTPException(409, "Replay version changed")
            if body.decision == "monitoring" and (not body.due or body.due <= datetime.now(timezone.utc)):
                raise HTTPException(422, "Cần hẹn thời gian kiểm tra tiếp theo")
            alert.update(status=body.decision, verification=body.model_dump(mode="json",exclude_none=True), verified_at=now())
            alert.setdefault("log", []).append({**alert["verification"], "time": alert["verified_at"]})
            if body.decision == "confirmed":
                if not body.pipe_id:
                    raise HTTPException(422, "Select the verified pipe")
                case_data = CaseInput(**{**LEAK, "pipe_id": body.pipe_id},
                                      request_id="alert:" + key, verified_by=body.operator, notes=body.note)
                event = {k: alert[k] for k in ("id", "detected_at", "score", "threshold", "model_version")}
                case = self.create(db, case_data, event)
                alert["case_id"] = case["id"]
            db.execute("UPDATE operation_replays SET payload=? WHERE id=?", (encode(alert), key))
            return case if body.decision == "confirmed" else alert
