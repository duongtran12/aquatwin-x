"""Local L-Town rehearsal catalog. Never infer households from hydraulic nodes."""

import json
from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import HTTPException
from pydantic import AwareDatetime, Field

from simulation.engine.inp_inspector import read_inp_elements
from simulation.ltown.config import NETWORK

from ..access import current, person, require_role, unit
from ..schemas.operations import Payload
from .operations import encode, now
from .work_audit import record


class Valve(Payload):
    id: str
    state: Literal["open", "closed", "unknown"]
    confidence: Literal["assumed", "checked"]


class Catalog(Payload):
    network_id: str
    network_hash: str
    name: str = Field(min_length=2, max_length=80)
    source: str = Field(min_length=3, max_length=160)
    checked_at: AwareDatetime
    nodes: list[str] = Field(min_length=1, max_length=1000)
    pipes: list[str] = Field(min_length=1, max_length=1000)
    priority: list[str] = Field(max_length=12)
    valves: list[Valve] = Field(max_length=2500)
    connections: dict[str, list[str]] = Field(max_length=1000)


class Activation(Payload):
    expected: int = Field(ge=0)
    catalog: Catalog


def initialize(db):
    db.execute("""CREATE TABLE IF NOT EXISTS zone_versions(team TEXT, revision INTEGER, payload TEXT NOT NULL,
        PRIMARY KEY(team,revision))""")


def active(db):
    if not db.execute(
        "SELECT 1 FROM sqlite_master WHERE name='zone_versions'"
    ).fetchone():
        return None
    row = db.execute(
        "SELECT payload FROM zone_versions WHERE team=? ORDER BY revision DESC LIMIT 1",
        (unit.get(),),
    ).fetchone()
    return json.loads(row[0]) if row else None


def describe(store):
    if current.get() not in ("engineer", "lead", "local"):
        raise HTTPException(403, "Ngoài phạm vi")
    with store.transaction() as db:
        return {
            "active": active(db),
            "example": {
                "network_id": NETWORK,
                "network_hash": store.current_versions()["inp_hash"],
                "source": "Bộ thử AquaTwin-X · dữ liệu giả lập",
                "name": "Vùng thử A",
                "checked_at": now(),
                "nodes": ["n155", "n159"],
                "pipes": ["p123"],
                "priority": ["n155"],
                "valves": [
                    {"id": "V_p123_START", "state": "open", "confidence": "assumed"}
                ],
                "connections": {"n155": ["TEST-001"], "n159": ["TEST-001"]},
            },
        }


def preview(store, catalog):
    if current.get() not in ("engineer", "lead", "local"):
        raise HTTPException(403, "Ngoài phạm vi")
    data = catalog.model_dump(mode="json")
    geo = read_inp_elements(store.service._network_path(NETWORK))
    reg = store.service._valve_registry(NETWORK)
    issues = []
    warnings = []
    if (
        data["network_id"] != NETWORK
        or data["network_hash"] != store.current_versions()["inp_hash"]
    ):
        issues.append("Sai mạng hoặc phiên bản")

    def check(label, values, allowed):
        if len(values) != len(set(values)):
            issues.append("Mã trùng · " + label)
        for code in sorted(set(values) - allowed):
            issues.append(label + " · " + code)

    check(
        "Nút", data["nodes"], {n["id"] for n in geo["nodes"] if n["type"] == "junction"}
    )
    check("Ống", data["pipes"], {p["id"] for p in geo["links"] if p["type"] == "pipe"})
    check("Ưu tiên", data["priority"], set(data["nodes"]))
    check("Đấu nối", data["connections"], set(data["nodes"]))
    for node, ids in data["connections"].items():
        if (
            len(ids) > 1000
            or len(set(ids)) != len(ids)
            or any(not v.strip() or len(v) > 80 for v in ids)
        ):
            issues.append("Kiểm tra mã đấu nối · " + node)
    valid = {v.valve_id: v.link_id for v in reg.valves}
    check("Van", [v.id for v in catalog.valves], set(valid))
    for v in catalog.valves:
        if valid.get(v.id) not in data["pipes"]:
            issues.append("Van ngoài tuyến · " + v.id)
        if v.state == "closed":
            issues.append(
                "Van đóng khác trạng thái nền. Cần phiên bản mạng phù hợp · " + v.id
            )
        if v.confidence == "assumed" or v.state == "unknown":
            warnings.append("Van giả định hoặc chưa rõ · " + v.id)
    missing = set(data["pipes"]) - {valid.get(v.id) for v in catalog.valves}
    warnings.extend("Thiếu van · " + p for p in sorted(missing))
    current_time = datetime.now(UTC)
    if catalog.checked_at > current_time:
        issues.append("Thời điểm đối chiếu ở tương lai")
    if current_time - catalog.checked_at > timedelta(days=30):
        warnings.append("Quá 30 ngày theo quy ước diễn tập")
    return {
        **data,
        "issues": issues,
        "warnings": warnings,
        "simulation_only": True,
        "unmapped": [n for n in data["nodes"] if not data["connections"].get(n)],
    }


def coverage(zone, nodes):
    mapping = (zone or {}).get("connections", {})
    unique = {k for n in nodes for k in mapping.get(n, [])}
    return {
        "connections": len(unique) if unique else None,
        "unmapped": sorted(n for n in set(nodes) if not mapping.get(n)),
        "zone": zone["name"] if zone else None,
        "revision": zone["revision"] if zone else None,
    }


def pin(c, zone):
    if not zone:
        return
    manual = c.setdefault("manual_priority", list(c.get("priority", [])))
    c["priority"] = sorted(set(manual + zone["priority"]))
    if len(c["priority"]) > 12:
        raise HTTPException(409, "Quá 12 điểm ưu tiên. Rà danh sách trước khi áp dụng.")
    c["zone"] = zone


def activate(store, body):
    require_role("lead")
    data = preview(store, body.catalog)
    if data["issues"]:
        raise HTTPException(422, " · ".join(data["issues"][:10]))
    with store.transaction(True) as db:
        current_data = active(db)
        if body.expected != (current_data or {}).get("revision", 0):
            raise HTTPException(409, "Danh mục đã đổi. Xem lại trước khi áp dụng.")
        data.update(
            revision=body.expected + 1,
            confirmed_by=person.get() or "local",
            confirmed_at=now(),
        )
        db.execute(
            "INSERT INTO zone_versions VALUES(?,?,?)",
            (unit.get(), data["revision"], encode(data)),
        )
        record(db, "zone", unit.get(), data["revision"], "activate", data)
        rows = db.execute(
            "SELECT payload FROM operation_cases WHERE json_extract(payload,'$.state') NOT IN ('closed','cancelled')"
        ).fetchall()
        for row in rows:
            c = json.loads(row[0])
            if c.get("scope_team", "L-Town") != unit.get():
                continue
            if c.get("work"):
                c.setdefault(
                    "stop_review",
                    {
                        "action": "defer",
                        "situation": "unknown",
                        "reason": "Danh mục đã đổi",
                        "at": now(),
                    },
                )
                c["zone_pending"] = data["revision"]
            else:
                c["withdrawn_through"] = c["revision"]
                c.update(
                    state="draft",
                    plan_id=None,
                    options=[],
                    rejected=[],
                    isolation=None,
                    open_links=[],
                )
                for k in ("search", "original_start"):
                    c.pop(k, None)
                pin(c, data)
            store.save(db, c)
        return data
