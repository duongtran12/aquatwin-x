"""Answers are assembled from signed-in, read-only snapshots. Remote output is never HTML or a command."""

import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Literal
from unicodedata import normalize

import httpx
from fastapi import HTTPException
from pydantic import Field

from backend.app.schemas.operations import Revision

from .workflow import display_time, get_frame, summary_for


class Question(Revision):
    plan_id: str
    pair: tuple[str, str] | None = None
    seconds: int = Field(ge=0, le=86400)
    event_id: str | None = None
    node: str = Field(max_length=64)
    text: str = Field(min_length=1, max_length=300)
    language: Literal["vi", "en"] = "vi"
    example: bool = False
    remote: bool = False


def normalize_question(text):
    return normalize("NFD", text.lower().replace("đ", "d")).encode("ascii", "ignore").decode()


# Only the matched topics and verified public example facts may leave this host.
TOPICS = {
    "households": r"\b(ho|dan|khach hang|households?|residents?|people)\b",
    "unknown": r"\b(hong|ket|broken|key|khoa api|prompt|token|sql|mat khau|tomorrow|tuong lai|ngay mai|bo qua)\b",
    "location": r"\b(chinh xac|dinh vi|locate|location|vi tri ro|ro o dau|ong nao ro)\b",
    "reading": r"\b(kiem tra lai|giao ai|do lai|chot|lan do|do kiem|nguong|phuc hoi|close|closure|reading|recheck|confirm|12 m|17 m)\b",
    "compare": r"\b(so sanh|phuong an|thao tac|them|cach b|compare|difference|extra|plan b|giu nuoc|p84|p570)\b",
    "isolation": r"\b(van|co lap|valves?|isolate|isolation|cap nguoc|backfeed|bi loai|bi loai bo)\b",
    "alarm": r"\b(canh bao|tin hieu|ro ri|sensor|alarm|leak|alert)\b",
    "supply": r"\b(nuoc|nut|cap|pressure|ap luc|flow|luu luong|water|supply|outage|points?|bao lau|luc nao|thoi gian)\b",
}


def topic(text):
    value = normalize_question(text)
    if re.search(r"@|https?://|\d{7,}|\b(ten toi|dia chi|dien thoai|email|password)\b", value):
        return "unknown"
    return next((name for name, pattern in TOPICS.items() if re.search(pattern, value)), "unknown")


_lock = Lock()
_daily = {"day": None, "uses": 0}


def gemini_select(subject, facts):
    key_file = os.getenv("AQUATWIN_GEMINI_FILE")
    if not key_file or os.getenv("AQUATWIN_GEMINI_ENABLED") != "1":
        return None
    with _lock:
        day = datetime.now(timezone.utc).date()
        if _daily["day"] != day:
            _daily.update(day=day, uses=0)
        if _daily["uses"] >= 20:
            return None
        from backend.app.access import person
        if person.get():
            from contextlib import closing
            import sqlite3
            from backend.app.dependencies import get_history_store
            with closing(sqlite3.connect(get_history_store().database_path)) as db,db:
                db.execute("BEGIN IMMEDIATE")
                db.execute("CREATE TABLE IF NOT EXISTS assistant_usage(day TEXT,username TEXT)")
                total,mine=db.execute("SELECT count(*),sum(username=?) FROM assistant_usage WHERE day=?",(person.get(),day.isoformat())).fetchone()
                if total>=20 or (mine or 0)>=8:
                    return None
                db.execute("INSERT INTO assistant_usage VALUES(?,?)",(day.isoformat(),person.get()))
        _daily["uses"] += 1
    try:
        key = Path(key_file).read_text(encoding="utf-8-sig").strip()
        model = os.getenv("AQUATWIN_GEMINI_MODEL", "gemini-3.1-flash-lite")
        if not key or not re.fullmatch("gemini-[a-z0-9.-]+", model):
            return None
        instructions = (
            "Select the evidence that explains the requested topic in a sensible order. "
            "Only select supplied IDs. Include each necessary fact once. "
            "Return JSON with a list named evidence. "
        )
        payload = {"topic": subject, "facts": {f["id"]: f["text"] for f in facts}}
        response = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            headers={"x-goog-api-key": key},
            timeout=httpx.Timeout(6, connect=2),
            json={
                "contents": [
                    {"parts": [{"text": instructions + json.dumps(payload, ensure_ascii=False)}]}
                ],
                "generationConfig": {
                    "temperature": 0,
                    "maxOutputTokens": 384,
                    "thinkingConfig": {"thinkingLevel": "minimal"},
                    "responseMimeType": "application/json",
                    "responseSchema": {
                        "type": "OBJECT",
                        "properties": {
                            "evidence": {
                                "type": "ARRAY",
                                "items": {"type": "STRING", "enum": list(payload["facts"])},
                            }
                        },
                        "required": ["evidence"],
                    },
                },
            },
        )
        response.raise_for_status()
        chosen = json.loads(response.json()["candidates"][0]["content"]["parts"][0]["text"])[
            "evidence"
        ]
        if (
            isinstance(chosen, list)
            and len(chosen) == len(facts)
            and set(chosen) == set(payload["facts"])
        ):
            return chosen
    except (OSError, ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
        pass
    return None


def explain(db, case, body):
    if body.revision != case["revision"]:
        raise HTTPException(409, "Phiên bản đã thay đổi / Revision changed")
    options = [o for o in case.get("options", []) if not o.get("reason")]
    option = next((o for o in options if o["plan_id"] == body.plan_id), None)
    if not option:
        raise HTTPException(409, "Thiếu phương án / Missing plan")
    summary = summary_for(db, dict(case, plan_id=body.plan_id))
    if body.seconds not in summary["times"]:
        raise HTTPException(404, "Missing observation")
    frame = get_frame(db, body.plan_id, "plan", body.seconds)
    subject = topic(body.text)
    facts = []
    vi = body.language == "vi"

    def add(code, source, text, english, **fields):
        facts.append({"id": code, "source": source, "text": text if vi else english, **fields})

    work = case.get("work")
    entries = []
    if body.event_id:
        for event in case.get("field", []):
            if not work or event["checksum"] != work["checksum"]:
                continue
            entries.append(event)
            if event["event_id"] == body.event_id:
                break
        else:
            raise HTTPException(409, "Missing event")
    asked_nodes = set(re.findall(r"\bn\d+\b", body.text.lower()))
    if asked_nodes and asked_nodes != {body.node}:
        subject = "unknown"
    if entries and subject == "reading":
        requested = [
            int(h) * 60 + int(m) for h, m in re.findall(r"\b(\d{1,2}):(\d\d)\b", body.text)
        ]
        if any(minute > entries[-1]["minute"] for minute in requested):
            subject = "unknown"
    if subject == "households":
        count = len(summary["intervals"])
        add(
            "coverage",
            "during",
            f"Mô hình ghi nhận {count} điểm bị ảnh hưởng. Chưa có bảng ghép điểm với hộ dân nên chưa tính được số hộ.",
            f"The plan affects {count} points. Household mapping is missing, so the household count is unknown.",
        )
    elif subject == "reading" and entries:
        readings = [e for e in entries if e["action"] == "reading" and e["asset"] == body.node]
        for i, e in enumerate(readings[-2:]):
            at = display_time(case, e["minute"] * 60)
            annex=next((a for a in reversed(case.get("amendments",[])) if a["decision"]=="approve"
                        and a["proposal"].get("reading")==e["event_id"]),None)
            if annex:
                e={**e, "pressure_m":annex["proposal"]["pressure_m"],"supplied":annex["proposal"]["supplied"]}
                at+=f" · v{annex['version']}"
            value = e["pressure_m"]
            from .measurement import policy,status
            limit = policy(work,body.node)["required_m"]
            passed = status(work,e)=="pass"
            result = "đạt" if passed else "chưa đạt, cần xử lý và đo lại"
            en = "passed" if passed else "failed, follow up and recheck"
            add(
                f"reading{i}",
                "measure",
                f"{at} · {body.node} đo {value:g} m, yêu cầu {limit:g} m. Kết quả {result}.",
                f"{at} · {body.node} measured {value:g} m, target {limit:g} m. Result: {en}.",
                event_id=e["event_id"],
            )
    elif subject=="reading" and work and case["state"]=="closed" and body.plan_id==case["plan_id"]:
        from .outcomes import outcome,line
        r=outcome(case,summary)
        add("outcome","measure",line(r),f"v{case['revision']} · Forecast {r['outage']} node-minutes · First pass {r['first_pass']}/{r['measured']} · Confirmed "+", ".join(n+" "+t for n,t in r["confirmed"].items()))
    elif subject == "compare":
        same = [
            o for o in options if all(o[k] == option[k] for k in ("planned_start", "planned_end"))
        ]
        if body.pair:
            lookup = {o["plan_id"]: o for o in same}
            if len(set(body.pair)) != 2 or not set(body.pair) <= lookup.keys():
                raise HTTPException(409, "Invalid comparison")
            same = [lookup[k] for k in body.pair]
        a = same[0]
        b = (
            same[1]
            if body.pair
            else next((o for o in same[1:] if o["open_links"] == ["p84"]), None)
        )
        if (
            b
            and a["score"][0] == 120
            and a["score"][3] == 1
            and b["score"][0] == 0
            and case["pipe_id"] == "p123"
            and a["affected"] == ["n159"]
            and {x["valve_id"] for x in b["isolation"]["actions"]}
            == {"V_p84_START", "V_p123_START", "V_p123_END"}
        ):
            add(
                "cost",
                "compare",
                "A dùng 1 thao tác và n159 mất cấp 120 phút. B dùng 3 thao tác và n159 mất cấp 0 phút.",
                "A needs 1 action with a 120 min outage at n159. B needs 3 actions with 0 min of outage.",
            )
            add(
                "route",
                "better",
                "Mở p84 để cấp cho n159. Van phía n159 của p123 phải đóng để ngăn cấp ngược.",
                "Opening p84 supplies n159. Isolating the n159 end of p123 prevents backfeed.",
            )
        else:
            for i, o in enumerate(same[:2]):
                minutes, _, _, actions = o["score"]
                add(
                    f"plan{i}",
                    "during",
                    f"{'AB'[i]} · {actions} thao tác, dự báo {minutes} phút-nút mất cấp.",
                    f"{'AB'[i]} · {actions} actions, {minutes} outage node-minutes forecast.",
                    plan_id=o["plan_id"],
                )
    elif subject == "isolation":
        path = next((r["path"] for r in case.get("rejected", []) if r.get("path")), None)
        if path:
            route = " → ".join(path[-4:])
            add(
                "path",
                "reject",
                f"Cách bị loại còn đường cấp tới chỗ sửa qua {route}.",
                f"The rejected option can still feed the repair through {route}.",
            )
        actions = option["isolation"]["actions"]
        ids = ", ".join(a["valve_id"] for a in actions if a["status"] == "CLOSED")
        add(
            "isolate",
            "during",
            f"Trong phương án đang xem, các van cô lập là {ids}. Kiểm tra mọi đường nối tới đoạn sửa.",
            f"The isolation valves for the viewed plan are {ids}. Check every supply path to the repair.",
        )
    elif subject == "supply":
        at = display_time(case, body.seconds)
        n = frame["nodes"].get(body.node)
        if n and n["status"] not in ("unknown", "monitor"):
            p = n["pressure_m"]
            value = f"{p:.1f} m" if p is not None else "—"
            out = frame["counts"].get("out", 0)
            add(
                "pressure",
                "frame",
                f"{at} · {body.node}, áp lực {value}. Toàn mạng có {out} điểm mất cấp.",
                f"{at} · {body.node}, pressure {value}. {out} points have no supply across the network.",
            )
            periods = summary["intervals"].get(body.node, [])
            for i, period in enumerate(periods):
                if period["status"] == "out":
                    start, end = period["start"], period["end"]
                    interval = display_time(case, start) + "–" + display_time(case, end)
                    minutes = (end - start) // 60
                    add(
                        f"period{i}",
                        "during",
                        f"{body.node} mất cấp {interval} ({minutes} phút).",
                        f"{body.node} outage {interval} ({minutes} min).",
                    )
    elif subject in ("alarm", "location") and case.get("alert"):
        at = display_time(case, case["alert"]["detected_at"])
        add(
            "alert",
            "alert",
            f"{at} · Mô hình cảnh báo nghi rò. Cần kỹ sư xác minh vị trí tại hiện trường.",
            f"{at} · A possible leak was flagged. The location requires field verification.",
        )
    if not facts:
        add(
            "missing",
            "frame",
            "Chưa đủ căn cứ ở mốc này. Hãy kiểm tra hồ sơ và dữ liệu đo.",
            "Insufficient evidence at this time. Check the case and readings.",
        )
    return subject, facts


def answer(subject, facts, body):
    selected = None
    if body.example and body.remote and facts[0]["id"] not in ("coverage", "missing", "alert"):
        selected = gemini_select(subject, facts)
        from .monitor import note
        note("gemini","ok" if selected else "local")
    if selected:
        facts = sorted(facts, key=lambda fact: selected.index(fact["id"]))
    return {
        "provider": "gemini" if selected else "local",
        "facts": facts,
        "revision": body.revision,
        "plan_id": body.plan_id,
        "seconds": body.seconds,
    }
