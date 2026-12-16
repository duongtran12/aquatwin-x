"""Compact work queue and versioned shift events for the L-Town exercise."""
from datetime import datetime, timezone, timedelta
from uuid import uuid4
import json
from typing import Literal

from fastapi import HTTPException
from pydantic import Field, AwareDatetime

from backend.app.access import (current, require_role, directory, visible, unit,
                                person as identity, urgent_visible, signal_visible)
from backend.app.schemas.operations import Payload, Revision
from .operations import encode, now
from .field import progress, require

LOCAL = timezone(timedelta(hours=7))


class Coordination(Revision):
    action: Literal["assign", "accept", "transfer", "receive", "notice", "reconcile", "recall", "hold", "release", "decline"]
    event_id: str = Field(min_length=1, max_length=80)
    operator: str = Field(min_length=1, max_length=80)
    note: str = Field(min_length=1, max_length=500)
    checksum: str = ""
    recipient: str = Field(default="", max_length=80)
    team: str = Field(default="", max_length=80)
    due: AwareDatetime | None = None
    channel: str = Field(default="", max_length=100)
    completed: str = Field(default="", max_length=500)
    exception: str = Field(default="", max_length=500)
    evidence: str = Field(default="", max_length=500)
    reference: str = ""


class Emergency(Payload):
    request_id: str = Field(min_length=1, max_length=80)
    source: str = Field(min_length=1, max_length=100)
    operator: str = Field(min_length=1, max_length=80)
    recipient: str = Field(min_length=1, max_length=80)
    reference: str = Field(default="",max_length=160)
    due: AwareDatetime | None = None
    occurred: AwareDatetime
    note: str = Field(min_length=1, max_length=500)


def urgent(store, body):
    require_role("engineer")
    data = body.model_dump(mode="json")
    if body.occurred > datetime.now(timezone.utc):
        raise HTTPException(422, "Thời điểm chuyển tin phải ở hiện tại hoặc trước đó")
    with store.transaction(True) as db:
        prior = db.execute("SELECT payload FROM operation_urgent WHERE request_id=?", (body.request_id,)).fetchone()
        if prior:
            event = json.loads(prior[0])
            if not urgent_visible(event):
                raise HTTPException(409, "Mã chuyển tin không khả dụng")
            require(all(event.get(k,"" if k=="reference" else None) == v for k,v in data.items()), "Mã chuyển tin đã sử dụng")
            return event
        if body.due and body.due<=datetime.now(timezone.utc):
            raise HTTPException(422,"Chọn hạn phản hồi trong tương lai")
        event = dict(data, id=uuid4().hex, created_at=now(), scope_team=unit.get(),
                     state="forwarded",events=[],follow_up=data["due"] or (datetime.now(timezone.utc)+timedelta(minutes=15)).isoformat(),
                     created_by=identity.get(), revision=1)
        db.execute("INSERT INTO operation_urgent VALUES(?,?)", (body.request_id, encode(event)))
        from .work_audit import record
        record(db, "urgent", event["id"], 1, "forwarded", event)
        return event


def stage(case):
    state = case["state"]
    if case.get("stop_review"):
        return "engineer","stop_review"
    if case.get("proposal"):
        return "lead","amend_review"
    if case.get("followup"):
        return "engineer","verify_change"
    if state=="cancelled":
        return None,"cancelled"
    if state == "closed":
        return None, "closed"
    if case.get("hold"):
        return "lead", "hold"
    if case.get("needs_reconciliation"):
        return "engineer", "reconcile"
    if state == "pending":
        return "lead", "review"
    if state in ("approved", "active"):
        dispatch = case.get("dispatch")
        if not dispatch:
            return "lead", "assign"
        if not dispatch.get("accepted"):
            return "field", "accept"
        p = progress(case)
        if p["stuck"]:
            return "field", "replan"
        if not p["repaired"]:
            return "field", "isolate" if p["isolate"] else "repair"
        if p["restore"]:
            return "field", "restore"
        if p["pending"]:
            return "field", "reading"
        if any(b["code"] in ("finish","photo","point") for b in case.get("closing_blocks",[])):
            return "field","finish"
        return "lead", "close"
    if state == "simulated":
        option = next((o for o in case.get("options", []) if o["plan_id"] == case["plan_id"]), None)
        if not option or option.get("reason"):
            return "engineer", "excluded"
    return "engineer", state


def coordinate(store, key, body):
    action = body.action
    fixed = {"recall":"lead", "hold":"lead", "release":"lead", "assign":"lead", "accept":"field", "notice":"lead", "reconcile":"engineer"}
    if action in fixed:
        require_role(fixed[action])
    with store.transaction(True) as db:
        case = store.get(db, key)
        entry = body.model_dump(mode="json")
        log = case.setdefault("coordination", [])
        existing = next((e for e in log if e["event_id"] == body.event_id), None)
        if existing:
            require_role(existing["role"])
            require(all(existing[k] == v for k,v in entry.items()), "Trùng mã ghi nhận")
            return case
        store.check(case, body.revision, workflow=True, coordination=True)
        owner, task = stage(case)
        role = fixed.get(action, owner)
        require(owner is not None, "Hồ sơ đã khóa")
        require_role(role)
        work = case.get("work")
        require((work or {}).get("checksum","") == body.checksum, "Phiếu đã thay đổi")
        handoff = case.get("handoff")
        if case.get("hold"):
            require(action=="release","Cần trưởng ca đối chiếu trước khi tiếp tục")
        if handoff and action not in ("recall","decline"):
            require(action == "receive" and body.reference == handoff["event_id"], "Đang chờ nhận ca")
        if action in ("assign", "transfer"):
            if directory.get() is not None:
                target = directory.get().get(body.recipient)
                require(target == ("field" if action=="assign" else owner), "Người nhận không còn thuộc vai này")
                entry["assignee_id"] = body.recipient
            if not body.recipient or not body.due or body.due <= datetime.now(timezone.utc):
                raise HTTPException(422, "Cần người nhận và hạn nhận trong tương lai")
        entry.update(at=now(), role=role, plan_id=case.get("plan_id"))
        if action in ("hold","release","recall","decline"):
            from .reassignment import transition
            transition(case,body,entry,owner,task)
        elif action == "assign":
            require(work and case["state"] in ("approved","active"), "Chưa có phiếu đã duyệt")
            require(body.team, "Cần đội nhận")
            prior = case.get("dispatch")
            require(not prior or (case["state"] == "approved" and not prior.get("accepted")),
                    "Không giao lại phiếu đang thực hiện")
            if prior:
                entry["supersedes"] = prior["event_id"]
                entry["previous"] = prior.get("assignee_id")
            case["dispatch"] = dict(entry)
        elif action == "accept":
            dispatch = case.get("dispatch")
            require(task == "accept" and dispatch["event_id"] == body.reference, "Lượt giao không còn hiệu lực")
            require(body.operator.casefold() == dispatch["recipient"].casefold(), "Sai tên người nhận")
            dispatch.update(accepted=entry["at"], accepted_by=body.operator)
        elif action == "transfer":
            require(body.completed and body.exception and body.evidence, "Thiếu nội dung bàn giao")
            require(not identity.get() or body.recipient!=identity.get(),"Chọn người nhận khác")
            require(task != "accept", "Hãy nhận phiếu trước khi bàn giao ca")
            case["handoff"] = dict(entry)
        elif action == "receive":
            require(handoff and body.operator.casefold() == handoff["recipient"].casefold(),
                    "Kiểm tra người nhận và lượt bàn giao")
            case.pop("handoff")
            if role == "field":
                entry["previous"]=case["dispatch"].get("assignee_id")
                case["dispatch"].update(recipient=body.operator,accepted_by=body.operator)
                if handoff.get("assignee_id"):
                    case["dispatch"]["assignee_id"]=body.operator
            case["shift_holder"] = {"operator": body.operator, "role":role, "at":entry["at"]}
        elif action == "notice":
            require(work and body.channel, "Cần bản duyệt và kênh thông báo")
            case["notice_review"] = entry
            case["notice_due"] = False
        elif action == "reconcile":
            require(task == "reconcile" and body.evidence, "Cần bằng chứng đối chiếu trạng thái gốc")
            case["needs_reconciliation"] = False
        from .work_audit import record
        record(db, "case", key, case["revision"] + 1, action, entry)
        log.append(entry)
        return store.save(db,case)


def queue(store, bucket, query, kind, day, cursor, limit):
    role = current.get()
    rows = []
    stamp = datetime.now(timezone.utc)

    def add(c, source, task, owner, due=None, suffix="", person="", detail=None):
        closed = owner is None
        mine = role in ("local", owner)
        if identity.get() and task in ("receive","point_accepted","point_assigned") and owner=="field":
            mine = mine and person == identity.get()
        tab = "done" if closed else "mine" if mine else "waiting"
        key = c["id"]
        code = {"leak":"SC", "maintenance":"BT", "alert":"CB", "emergency":"KC","investigation":"XM","survey":"KS","point":"ĐO"}[source]+"-"+key[:6].upper()
        time = c.get("updated_at") or c.get("verified_at") or c["created_at"]
        due_at = datetime.fromisoformat(due) if due else None
        overdue = not closed and due_at is not None and due_at < stamp
        block = task in ("returned","blocked","excluded","replan","reconcile","notice")
        priority = "blocked" if block else "late" if overdue else "normal"
        issued = c.get("dispatch") or {}
        at = (c.get("handoff") or {}).get("at") or (issued.get("at") if task == "accept" else time)
        planned = c.get("origin")
        if planned:
            planned = (datetime.fromisoformat(planned)+timedelta(seconds=c["planned_start"])).isoformat()
        if day:
            if day == "exercise":
                if planned or source == "emergency":
                    return
            else:
                date = planned or (detail or {}).get("occurred") or due
                if not date or datetime.fromisoformat(date).astimezone(LOCAL).date().isoformat() != day:
                    return
        if kind and kind != (task if kind == "returned" else source):
            return
        if query.strip().casefold() not in " ".join([code,key,c.get("pipe_id",""),person,task,c.get("location","")]).casefold():
            return
        if source=="point":
            url="?point="+key
        elif source == "survey":
            url = "?survey="+key
        elif source == "investigation":
            url = "?investigation="+key
        elif source == "alert":
            url = "?alert="+key
        elif source == "emergency":
            url = "?emergency="+key
        else:
            url = "?case="+key
        rows.append(dict(id=key, code=code, source=source, task=task, owner=owner, bucket=tab,
                         priority=priority, person=person, pipe=c.get("pipe_id"), due=due,
                         at=at, updated_at=time, revision=c.get("revision",len(c.get("log",[]))),
                         planned=planned, start=c.get("planned_start"), detected=c.get("detected_at"),
                         url=url, actions=[task] if mine and not closed else ["view"],
                         detail=detail, row_key=key+suffix))

    with store.transaction() as db:
        db.execute("BEGIN")
        for row in db.execute("SELECT payload FROM operation_cases"):
            c = json.loads(row[0])
            from .point_work import pending as points
            for j in points(c):
                late=datetime.fromisoformat(j["due"])<=stamp
                manager=j["state"]=="hold" or (role=="lead" and (late or j["recipient"] not in (directory.get() or {})))
                add(dict(j,pipe_id=j["asset"]),"point","point_"+j["state"],"lead" if manager else "field",j["due"],person=j["recipient"])
            if not visible(c):
                continue
            owner, task = stage(c)
            shift = c.get("handoff")
            dispatch = c.get("dispatch") or {}
            holder = c.get("shift_holder") or {}
            person = holder.get("operator","") if holder.get("role")==owner else ""
            if shift and not c.get("stop_review"):
                add(c,c["type"],"receive",owner,shift["due"],person=shift["recipient"])
                if role=="lead" and (datetime.fromisoformat(shift["due"])<=stamp or
                        (directory.get() is not None and shift["recipient"] not in directory.get())):
                    add(c,c["type"],"recall","lead",shift["due"],"-recall",shift["recipient"])
            else:
                if owner == "field":
                    person = person or dispatch.get("recipient","")
                add(c,c["type"],task,owner,dispatch.get("due") if task == "accept" else None,person=person)
                if c.get("notice_due") and owner and task != "replan":
                    add(c,c["type"],"notice","lead",suffix="-notice")
        from .surveys import pending
        for visit,_seen in pending(db):
            task = "survey_accept" if visit["state"]=="assigned" else "survey_return"
            add(visit,"survey",task,"field",visit["due"],person=visit["recipient"])
        from .investigations import listing
        for item in listing(db):
            if item["state"] == "dismissed":
                add(item, "investigation", "false_alarm", None, person=item["owner"])
                continue
            if item["state"] == "surveying":
                visit = item["visits"][-1]
                add(item,"investigation","surveying","field",visit["due"],person=visit["recipient"])
                continue
            if item["state"] == "verified":
                add(item, "investigation", "verified", None, person=item["owner"])
                continue
            add(item, "investigation", item["state"], "engineer", item["due"], person=item["owner"])
            if (role == "lead" and item["due"] and datetime.fromisoformat(item["due"]) <= stamp):
                add(item, "investigation", "escalated", "lead", item["due"], "-due", item["owner"])
        for row in db.execute("SELECT payload FROM operation_replays"):
            r = json.loads(row[0])
            if not signal_visible(r) or r.get("investigation_id") or r.get("detected_at") is None or r.get("case_id"):
                continue
            v = r.get("verification") or {}
            status = r["status"]
            add(r,"alert",status if status in ("monitoring","false_alarm") else "verify",
                None if status == "false_alarm" else "engineer", v.get("due"), person=v.get("operator",""))
        for row in db.execute("SELECT payload FROM operation_urgent"):
            u = json.loads(row[0])
            if not urgent_visible(u):
                continue
            state=u.get("state","forwarded")
            due=u.get("follow_up") or u.get("due") or u["created_at"]
            owner=None if state=="resolved" else "lead" if role=="lead" and datetime.fromisoformat(due)<=stamp else "engineer"
            add(u,"emergency",state,owner,due=due,person=u["recipient"],detail=u)

    counts = {name: sum(r["bucket"]==name for r in rows) for name in ("mine","waiting","done")}
    items = [r for r in rows if r["bucket"] == bucket]
    items.sort(key=lambda r: (["blocked","late","normal"].index(r["priority"]),r["at"],r["row_key"]))
    if bucket == "done":
        items.reverse()
    return dict(counts=counts, items=items[cursor:cursor+limit],
                next_cursor=cursor+limit if cursor+limit<len(items) else None,
                as_of=stamp.isoformat())
