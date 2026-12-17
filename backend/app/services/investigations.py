"""An unlocated report is work in its own right, not a pipe repair."""

import json
from datetime import UTC, datetime
from typing import Literal
from uuid import uuid4

from fastapi import HTTPException
from pydantic import AwareDatetime, Field, model_validator

from simulation.ltown.config import digest

from ..access import current, person, require_role, same_unit, unit
from ..schemas.operations import Payload
from .operations import encode, now
from .work_audit import record


class Command(Payload):
    request_id: str = Field(min_length=1, max_length=100)
    note: str = Field(min_length=3, max_length=500)
    due: AwareDatetime | None = None

    @model_validator(mode="after")
    def reason(self):
        if sum(c.isalnum() for c in self.note) < 3:
            raise ValueError("Ghi rõ căn cứ hoặc thông tin cần kiểm tra")
        return self


class Intake(Command):
    source: Literal["resident", "patrol", "signal"]
    occurred: AwareDatetime
    alert_id: str | None = Field(None, min_length=1, max_length=80)
    related_id: str | None = Field(None, min_length=1, max_length=80)
    location: str = Field("", max_length=200)


class Update(Command):
    revision: int = Field(ge=1)
    action: Literal["follow_up", "dismiss", "reopen"]
    location: str = Field("", max_length=200)


def initialize(db):
    from .surveys import initialize as init_surveys

    init_surveys(db)
    db.executescript("""
      CREATE TABLE IF NOT EXISTS investigations(
        id TEXT PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS investigation_commands(
        request_id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, parent TEXT NOT NULL, result TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS investigation_sources(
        fingerprint TEXT PRIMARY KEY, parent TEXT NOT NULL, alert_id TEXT UNIQUE);
    """)


def allowed(item):
    if not same_unit(item):
        return False
    return current.get() in ("lead", "local") or (
        current.get() == "engineer" and item["owner"] == (person.get() or current.get())
    )


def read(db, key):
    row = db.execute("SELECT payload FROM investigations WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Không thấy tin")
    item = json.loads(row[0])
    if not allowed(item):
        raise HTTPException(403, "Tin ngoài phạm vi phụ trách")
    return item


def listing(db):
    for row in db.execute("SELECT payload FROM investigations ORDER BY rowid DESC"):
        item = json.loads(row[0])
        if allowed(item):
            yield item


def duplicate(db, body, key):
    fp = digest(
        [body.model_dump(mode="json"), key, unit.get(), person.get(), current.get()]
    )
    prior = db.execute(
        "SELECT * FROM investigation_commands WHERE request_id=?", (body.request_id,)
    ).fetchone()
    if not prior:
        return fp, None
    if prior["fingerprint"] != fp:
        raise HTTPException(409, "Mã đã dùng cho thao tác khác")
    read(db, prior["parent"])
    return fp, json.loads(prior["result"])


def save(db, item, body, fp, action):
    item["revision"] += 1
    item["updated_at"] = now()
    event = {
        "action": action,
        "by": person.get() or current.get(),
        "at": item["updated_at"],
        "note": body.note,
        "due": item.get("due"),
        "state": item["state"],
        "revision": item["revision"],
    }
    item["history"].append(event)
    payload = encode(item)
    db.execute(
        """INSERT INTO investigations VALUES(?,?,?) ON CONFLICT(id)
                  DO UPDATE SET revision=excluded.revision,payload=excluded.payload""",
        (item["id"], item["revision"], payload),
    )
    db.execute(
        "INSERT INTO investigation_commands VALUES(?,?,?,?)",
        (body.request_id, fp, item["id"], payload),
    )
    record(
        db,
        "investigation",
        item["id"],
        item["revision"],
        action,
        body.model_dump(mode="json"),
    )
    return item


def deadline(body):
    if not body.due or body.due <= datetime.now(UTC):
        raise HTTPException(422, "Chọn hạn kiểm tra trong tương lai")
    return body.due.isoformat()


def create(store, body):
    require_role("engineer")
    with store.transaction(True) as db:
        fp, prior = duplicate(db, body, None)
        if prior:
            return prior
        if body.occurred > datetime.now(UTC) or (body.source == "signal") != bool(
            body.alert_id
        ):
            raise HTTPException(422, "Kiểm tra giờ nhận và nguồn cảnh báo")
        source = body.model_dump(
            mode="json", exclude={"request_id", "due", "related_id"}
        )
        source["occurred"] = body.occurred.astimezone(UTC).isoformat()
        signature = digest([unit.get(), source])
        if db.execute(
            "SELECT 1 FROM investigation_sources WHERE fingerprint=? OR alert_id=?",
            (signature, body.alert_id),
        ).fetchone():
            raise HTTPException(409, "Nguồn đã được ghi. Mở tin gốc để đối chiếu.")
        if body.related_id:
            item = read(db, body.related_id)
            if item["state"] not in ("unlocated", "investigating"):
                raise HTTPException(
                    409, "Tin không còn nhận bổ sung. Kiểm tra trạng thái."
                )
        else:
            item = {
                "id": uuid4().hex,
                "revision": 0,
                "created_at": now(),
                "owner": person.get() or current.get(),
                "scope_team": unit.get(),
                "sources": [],
                "history": [],
                "location": "",
                "due": deadline(body),
            }
        if body.alert_id:
            alert = store.get(db, body.alert_id, replay=True)
            if (
                alert.get("detected_at") is None
                or alert["status"] not in ("alert", "monitoring")
                or alert.get("investigation_id")
            ):
                raise HTTPException(409, "Tín hiệu đã xử lý hoặc chưa cảnh báo")
            if alert.get("scenario_id"):
                source["assumptions"] = alert["assumptions"]
            alert["investigation_id"] = item["id"]
            db.execute(
                "UPDATE operation_replays SET payload=? WHERE id=?",
                (encode(alert), body.alert_id),
            )
            source.update(
                {
                    k: alert[k]
                    for k in ("detected_at", "score", "threshold", "model_version")
                }
            )
        db.execute(
            "INSERT INTO investigation_sources VALUES(?,?,?)",
            (signature, item["id"], body.alert_id),
        )
        item["sources"].append(source)
        item["location"] = body.location or item["location"]
        item["state"] = "investigating" if item["location"] else "unlocated"
        return save(db, item, body, fp, "link" if body.related_id else "intake")


def update(store, key, body):
    with store.transaction(True) as db:
        item = read(db, key)
        fp, prior = duplicate(db, body, key)
        if prior:
            return prior
        if body.revision != item["revision"] or item["state"] not in (
            "unlocated",
            "investigating",
            "dismissed",
        ):
            raise HTTPException(409, "Tin đã thay đổi. Tải lại trước khi tiếp tục.")
        if (item["state"] == "dismissed") != (body.action == "reopen"):
            raise HTTPException(409, "Kiểm tra trạng thái tin")
        if body.action == "dismiss":
            item.update(state="dismissed", due=None)
        else:
            item["due"] = deadline(body)
            item["location"] = body.location or item["location"]
            item["state"] = "investigating" if item["location"] else "unlocated"
        return save(db, item, body, fp, body.action)


def confirm(store, key, body):
    from ..schemas.operations import CaseInput

    require_role("engineer")
    with store.transaction(True) as db:
        item = read(db, key)
        fp, prior = duplicate(db, body, key)
        if prior:
            return store.get(db, prior["case_id"])
        if (
            item["state"] not in ("unlocated", "investigating")
            or item["revision"] != body.investigation_revision
        ):
            raise HTTPException(409, "Tin đã thay đổi hoặc đã liên kết phiếu")
        if body.type != "leak":
            raise HTTPException(422, "Cần phiếu sửa rò")
        signals = [
            store.get(db, s["alert_id"], replay=True)
            for s in item["sources"]
            if s.get("alert_id")
        ]
        if any(
            a.get("case_id")
            or a.get("investigation_id") != key
            or a["versions"] != store.current_versions()
            or body.origin
            or body.planned_start < a["detected_at"]
            for a in signals
        ):
            raise HTTPException(409, "Kiểm tra cảnh báo, mạng và giờ dừng")
        alert = (
            {
                k: signals[0][k]
                for k in ("id", "detected_at", "score", "threshold", "model_version")
            }
            if signals
            else None
        )
        case_input = CaseInput(
            **body.model_dump(exclude={"investigation_revision", "request_id"}),
            request_id="investigation:" + key,
        )
        case = store.create(db, case_input, alert, key)
        for signal in signals:
            signal.update(
                case_id=case["id"],
                status="confirmed",
                verified_at=now(),
                verification={
                    "operator": body.verified_by,
                    "decision": "confirmed",
                    "note": body.notes,
                    "pipe_id": body.pipe_id,
                    "proof": body.proof.model_dump(mode="json"),
                },
            )
            signal.setdefault("log", []).append(
                {**signal["verification"], "time": now()}
            )
            db.execute(
                "UPDATE operation_replays SET payload=? WHERE id=?",
                (encode(signal), signal["id"]),
            )
        item.update(
            case_id=case["id"], pipe_id=body.pipe_id, state="verified", due=None
        )
        command = Command(request_id=body.request_id, note=body.notes)
        save(db, item, command, fp, "confirmed")
        return case
