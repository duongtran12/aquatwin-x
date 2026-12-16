"""Directed investigation visits. No pipe repair is created by a field report."""

import base64
import binascii
import json
from hashlib import sha256
from typing import Literal
from uuid import uuid4

from fastapi import HTTPException
from pydantic import Field

from simulation.engine.inp_inspector import read_inp_elements
from simulation.ltown.config import NETWORK, digest

from ..access import current, directory, person, require_role, same_unit
from ..schemas.operations import Payload
from . import evidence, investigations
from .operations import encode, now


class Assignment(investigations.Command):
    revision: int = Field(ge=1)
    recipient: str = Field(min_length=1, max_length=80)
    pipes: list[str] = Field(min_length=1, max_length=150)


class Answer(Payload):
    action: Literal["accept", "decline", "return"]
    revision: int = Field(ge=1)
    request_id: str = Field(min_length=1, max_length=100)
    note: str = Field("", max_length=500)
    checked: list[str] = Field(default_factory=list, max_length=150)
    result: Literal["negative", "suspect", "more"] | None = None
    candidate: str = Field("", max_length=80)
    photo: str = Field("", max_length=7000000)


def initialize(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS survey_routes(
          id TEXT PRIMARY KEY, parent TEXT NOT NULL, recipient TEXT NOT NULL, seen TEXT);
        CREATE INDEX IF NOT EXISTS survey_inbox ON survey_routes(recipient);
        CREATE TABLE IF NOT EXISTS survey_images(id TEXT PRIMARY KEY, sha TEXT NOT NULL, image BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS survey_replies(
          request_id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, result TEXT NOT NULL);
    """)


def assign(store, key, body):
    require_role("engineer")
    with store.transaction(True) as db:
        item = investigations.read(db, key)
        fp, prior = investigations.duplicate(db, body, key)
        if prior:
            return prior
        if (
            item["revision"] != body.revision
            or item["state"] != "investigating"
            or not item["location"]
        ):
            raise HTTPException(409, "Cần tin có vị trí và phiên bản hiện hành")
        if (
            directory.get() is not None
            and directory.get().get(body.recipient) != "field"
        ):
            raise HTTPException(
                422, "Chọn nhân viên hiện trường còn hiệu lực trong đội"
            )
        geo = read_inp_elements(store.service._network_path(NETWORK))
        ids = {link["id"] for link in geo["links"] if link["type"] == "pipe"}
        if len(set(body.pipes)) != len(body.pipes) or not set(body.pipes) <= ids:
            raise HTTPException(422, "Kiểm tra mã ống trùng hoặc không thuộc mạng")
        visits = item.setdefault("visits", [])
        visit = {
            "id": uuid4().hex,
            "parent": key,
            "round": len(visits) + 1,
            "revision": 1,
            "recipient": body.recipient,
            "location": item["location"],
            "question": body.note,
            "pipes": body.pipes,
            "remaining": body.pipes,
            "checked": [],
            "state": "assigned",
            "created_at": now(),
            "due": investigations.deadline(body),
            "versions": store.current_versions(),
        }
        visits.append(visit)
        item["state"] = "surveying"
        db.execute(
            "INSERT INTO survey_routes VALUES(?,?,?,NULL)",
            (visit["id"], key, body.recipient),
        )
        return investigations.save(db, item, body, fp, "assign_survey")


def lookup(db, key):
    row = db.execute(
        "SELECT payload FROM investigations i JOIN survey_routes s ON s.parent=i.id WHERE s.id=?",
        (key,),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Không thấy lượt khảo sát")
    item = json.loads(row[0])
    visit = next(v for v in item["visits"] if v["id"] == key)
    if not (
        investigations.allowed(item)
        or (
            same_unit(item)
            and current.get() == "field"
            and (not person.get() or person.get() == visit["recipient"])
        )
    ):
        raise HTTPException(403, "Bạn không phụ trách lượt này")
    return item, visit


def pending(db):
    if current.get() not in ("local", "field"):
        return
    rows = db.execute(
        """SELECT s.id,s.seen,i.payload FROM survey_routes s JOIN investigations i
          ON s.parent=i.id WHERE (?='' OR s.recipient=?) AND json_extract(i.payload,'$.state')='surveying'
          ORDER BY s.rowid DESC""",
        (person.get(), person.get()),
    )
    for key, seen, payload in rows:
        item = json.loads(payload)
        visit = item["visits"][-1]
        if same_unit(item) and visit["id"] == key:
            yield visit, seen


def messages(store):
    with store.transaction() as db:
        return [
            {
                "id": "survey-" + v["id"],
                "survey_id": v["id"],
                "revision": v["revision"],
                "latest": v["revision"],
                "role": "field",
                "task": "survey_accept"
                if v["state"] == "assigned"
                else "survey_return",
                "created": v["created_at"],
                "seen": seen,
            }
            for v, seen in pending(db)
        ]


def mark(store, key):
    require_role("field")
    with store.transaction(True) as db:
        lookup(db, key)
        db.execute(
            "UPDATE survey_routes SET seen=COALESCE(seen,?) WHERE id=?", (now(), key)
        )
        return {"read": True}


def answer(store, key, body):
    require_role("field")
    signature = digest([key, person.get(), current.get(), body.model_dump()])
    image = None
    if body.photo:
        try:
            image, _ = evidence.sanitize(base64.b64decode(body.photo, validate=True))
        except (ValueError, binascii.Error) as error:
            raise HTTPException(422, "Kiểm tra ảnh") from error
    with store.transaction(True) as db:
        item, v = lookup(db, key)
        prior = db.execute(
            "SELECT fingerprint,result FROM survey_replies WHERE request_id=?",
            (body.request_id,),
        ).fetchone()
        if prior:
            if signature != prior[0]:
                raise HTTPException(409, "Mã phản hồi đã sử dụng")
            return json.loads(prior[1])
        expected = "accepted" if body.action == "return" else "assigned"
        if (
            v["revision"] != body.revision
            or v["state"] != expected
            or item["state"] != "surveying"
            or item["visits"][-1]["id"] != key
        ):
            raise HTTPException(409, "Lượt đã thay đổi. Tải lại việc.")
        if body.action != "accept" and sum(c.isalnum() for c in body.note) < 3:
            raise HTTPException(422, "Cần lý do hoặc kết quả khảo sát")
        if body.action == "return":
            if (
                not body.result
                or not set(body.checked) <= set(v["pipes"])
                or len(body.checked) != len(set(body.checked))
                or (not body.checked and body.result != "more")
                or (body.result == "suspect" and body.candidate not in body.checked)
                or (body.result != "suspect" and body.candidate)
            ):
                raise HTTPException(422, "Kiểm tra phần đã khảo sát và đoạn nghi ngờ")
            v.update(
                checked=body.checked,
                remaining=[p for p in v["pipes"] if p not in body.checked],
                candidate=body.candidate,
                result=body.result,
            )
            if image:
                v["photo_hash"] = sha256(image).hexdigest()
                db.execute(
                    "INSERT INTO survey_images VALUES(?,?,?)",
                    (key, v["photo_hash"], image),
                )
        elif body.checked or body.candidate or body.result or image:
            raise HTTPException(422, "Nhận lượt trước khi gửi kết quả")
        if body.action == "accept":
            v.update(state="accepted", accepted_at=now())
        else:
            v.update(
                state="returned" if body.action == "return" else "declined",
                note=body.note,
                returned_at=now(),
            )
            item["state"] = "investigating"
        v["revision"] += 1
        # Save metadata only in the audit stream. Store the photo exactly once.
        event = body.model_copy(
            update={
                "request_id": "survey:" + uuid4().hex,
                "photo": v.get("photo_hash", ""),
            }
        )
        investigations.save(db, item, event, signature, body.action + "_survey")
        db.execute(
            "INSERT INTO survey_replies VALUES(?,?,?)",
            (body.request_id, signature, encode(v)),
        )
        return v
