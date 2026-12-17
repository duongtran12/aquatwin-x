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
            db.execute("""CREATE TABLE IF NOT EXISTS leak_exercises (
                id TEXT PRIMARY KEY, team TEXT NOT NULL, owner TEXT NOT NULL,
                name_key TEXT NOT NULL, metadata TEXT NOT NULL, observations BLOB NOT NULL,
                archived INTEGER NOT NULL DEFAULT 0)""")
            db.execute("""CREATE UNIQUE INDEX IF NOT EXISTS active_exercise_name
                ON leak_exercises(team, owner, name_key) WHERE archived=0""")
            db.execute("""CREATE TABLE IF NOT EXISTS operation_replays (
                id TEXT PRIMARY KEY, payload TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS operation_frames (
                run_id TEXT, phase TEXT, seconds INTEGER, frame BLOB NOT NULL,
                PRIMARY KEY(run_id,phase,seconds))""")
            from .work_audit import migrate
            migrate(db)
            from .zones import initialize as zones_init
            zones_init(db)
            from .calendar import initialize as calendar_init
            calendar_init(db)
            from .queue_index import initialize as queue_init
            queue_init(db)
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
        if case.get("stop_review") or case.get("state")=="cancelled":
            raise HTTPException(409,"Phiếu tạm dừng hoặc đã hủy")
        if not coordination and (case.get("handoff") or case.get("needs_reconciliation") or case.get("hold")):
            raise HTTPException(409, "Chờ nhận ca hoặc xác minh trạng thái van")
        if not workflow and case["state"] not in ("draft", "blocked", "isolated_plan", "simulated", "returned"):
            raise HTTPException(409, "Phiên bản đang khóa")
        if case["revision"] != revision or case["versions"] != self.current_versions():
            raise HTTPException(409, "Case, network or valves changed. Reload before continuing.")

    def save(self, db, case):
        from .completion import attach
        from .zones import coverage,pin,active
        if case["state"]=="draft" and case.pop("zone_pending",None):
            pin(case,active(db))
        for option in case.get("options",[]):
            option["coverage"]=coverage(case.get("zone"),option.get("affected",[]))
        attach(db,case)
        if case.get("proof"):
            case["parameter_sources"]={k:case["proof"]["parameters"] for k in ("area","position_percent","start_time")}
        from .calendar import write
        write(db,case)
        case["actor"] = current.get()
        if person.get():
            case.setdefault("author", person.get())
            case["updated_by"] = person.get()
        case["revision"] += 1
        case["updated_at"] = now()
        snapshot = encode(case)
        db.execute("UPDATE operation_cases SET revision=?, payload=? WHERE id=?",
                   (case["revision"], snapshot, case["id"]))
        from .queue_index import write as project
        project(db,case)
        db.execute("INSERT INTO operation_events VALUES(?,?,?)", (case["id"], case["revision"], snapshot))
        if self.path.name != "ltown-examples.db":
            evidence.changed(db,case)
            from .documents import capture
            capture(db,case)
        return case

    def check_proof(self,db,body,investigation_id=None):
        if body.type != "leak":
            if body.proof:
                raise HTTPException(422,"Phiếu bảo trì không dùng chứng cứ rò")
            return
        proof=body.proof
        if not proof or sum(c.isalnum() for c in body.notes)<3:
            raise HTTPException(422,"Cần nguồn xác minh, hai đầu tuyến và xác nhận giả định")
        from simulation.engine.inp_inspector import read_inp_elements
        geo=read_inp_elements(self.service._network_path(NETWORK))
        link=next((l for l in geo["links"] if l["type"]=="pipe" and l["id"]==body.pipe_id),None)
        if not link or {link["source"],link["target"]}!=set(proof.endpoints):
            raise HTTPException(422,"Hai đầu ống không khớp mạng")
        if proof.kind=="survey":
            from .surveys import lookup
            item,v=lookup(db,proof.reference)
            if (item["id"]!=investigation_id or v.get("result")!="suspect" or
                v["candidate"]!=body.pipe_id or v["recipient"]!=proof.reporter or
                v["returned_at"]!=proof.observed_at or v["versions"]!=self.current_versions()):
                raise HTTPException(422,"Lượt khảo sát không khớp vị trí hoặc phiên bản mạng")
        if proof.parameters=="exercise" and any(getattr(body,k)!=LEAK[k] for k in ("area","position_percent","start_time")):
            raise HTTPException(422,"Ghi rõ nguồn tham số đã thay đổi")

    def create(self, db, body, alert=None, investigation_id=None):
        self.check_proof(db,body,investigation_id)
        fingerprint = digest(body.model_dump(exclude={"origin"} if not body.origin else set()))
        if not body.proof:
            fingerprint = digest(body.model_dump(exclude={"proof"} | ({"origin"} if not body.origin else set())))
        previous = db.execute("SELECT * FROM operation_cases WHERE request_id=?", (body.request_id,)).fetchone()
        if previous:
            existing = self.get(db, previous["id"])
            if existing.get("investigation_id") != investigation_id or previous["fingerprint"] != fingerprint:
                raise HTTPException(409, "Request already used for another case")
            return existing
        if (not alert and body.request_id.startswith("alert:")) or (
                not investigation_id and body.request_id.startswith("investigation:")):
            raise HTTPException(422, "Reserved request id")
        case = {**body.model_dump(), "id": uuid4().hex, "revision": 0, "versions": self.validate(body),
                "state": "draft", "investigation_id":investigation_id, "scope_team": unit.get(), "alert": alert, "created_at": now(), "source": "exercise",
                "verified_at": now() if body.type == "leak" else None}
        from .zones import pin,active
        pin(case,active(db))
        if investigation_id:
            parent = json.loads(db.execute("SELECT payload FROM investigations WHERE id=?",(investigation_id,)).fetchone()[0])
            case["signals"]=[s["alert_id"] for s in parent["sources"] if s.get("alert_id")]
        db.execute("INSERT INTO operation_cases VALUES(?,?,?,?,0,'{}')",
                   (case["id"], body.request_id, fingerprint, alert["id"] if alert else None))
        return self.save(db, case)

    def edit(self, case_id, body):
        with self.transaction(True) as db:
            case = self.get(db, case_id)
            correcting = body.type=="leak" and case["pipe_id"]!=body.pipe_id
            self.check(case, body.revision, workflow=correcting and case["state"]=="pending" and not case.get("work"))
            if case["type"] != body.type or case["request_id"] != body.request_id:
                raise HTTPException(409, "Case identity changed")
            self.check_proof(db,body,case.get("investigation_id"))
            if correcting:
                if (case.get("work") or sum(c.isalnum() for c in body.correction_reason)<3
                    or body.proof.reference==(case.get("proof") or {}).get("reference")):
                    raise HTTPException(422,"Đổi ống cần nguồn đối chiếu mới và lý do")
                case.setdefault("corrections",[]).append({"from":case["pipe_id"],"to":body.pipe_id,
                    "reason":body.correction_reason,"by":person.get() or body.verified_by,"at":now(),
                    "previous_plan":case.get("plan_id"),"withdrawn":case["state"]=="pending"})
                case["verified_at"]=now()
                if case.get("investigation_id"):
                    from . import investigations
                    item=investigations.read(db,case["investigation_id"])
                    item["pipe_id"]=body.pipe_id
                    event=investigations.Command(request_id=uuid4().hex,note=body.correction_reason)
                    investigations.save(db,item,event,uuid4().hex,"correct")
                for source in case.get("signals",[]) or ([case["alert"]["id"]] if case.get("alert") else []):
                    alert=self.get(db,source,replay=True)
                    alert["verification"]={"pipe_id":body.pipe_id,"operator":body.verified_by,
                        "decision":"confirmed","note":body.notes,"proof":body.proof.model_dump(mode="json")}
                    alert.setdefault("log",[]).append({**alert["verification"],"time":now()})
                    db.execute("UPDATE operation_replays SET payload=? WHERE id=?",(encode(alert),source))
            if case["alert"] and body.origin:
                raise HTTPException(422, "Giữ nguyên giờ của chuỗi phát lại")
            if case["alert"] and body.planned_start < case["alert"]["detected_at"]:
                raise HTTPException(422, "Không thể đóng van trước cảnh báo")
            self.validate(body)
            case.update(body.model_dump(exclude={"revision"}))
            if case.get("zone"):
                from .zones import pin
                case["manual_priority"]=[n for n in body.priority if n not in case["zone"]["priority"]]
                pin(case,case["zone"])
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
        from .completion import attach
        return result if replay else attach(db,result)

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
                case_data = CaseInput(**{**LEAK, **alert.get("assumptions", {}), "pipe_id": body.pipe_id},
                                      request_id="alert:" + key, verified_by=body.operator, notes=body.note, proof=body.proof)
                event = {k: alert[k] for k in ("id", "detected_at", "score", "threshold", "model_version")}
                case = self.create(db, case_data, event)
                alert["case_id"] = case["id"]
            db.execute("UPDATE operation_replays SET payload=? WHERE id=?", (encode(alert), key))
            return case if body.decision == "confirmed" else alert
