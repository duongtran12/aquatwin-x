"""Read-only, versioned help and analysis grounded in accessible operations."""

from collections import Counter
from datetime import date, timedelta
import re
from typing import Literal
from pydantic import BaseModel, Field
from fastapi import HTTPException
from backend.app.access import current
from . import explanation, insights
from .operations import now
from .shift import stage


class Query(BaseModel):
    mode: Literal["help", "case", "history"]
    language: Literal["vi", "en"] = "vi"
    question: str = Field(min_length=1, max_length=300)
    case_id: str | None = None
    revision: int | None = None
    seconds: int | None = Field(None, ge=0, le=86400)
    node: str | None = None
    plan_ids: list[str] = Field(default_factory=list, max_length=2)
    event_id: str | None = None
    start: date | None = None
    end: date | None = None
    pipe: str = ""
    example: bool = False
    remote: bool = False


GUIDE = [
    (
        "nhan phieu|nhan viec|accept",
        "field",
        "",
        "Mở Việc trong ca → phiếu giao đích danh. Kiểm tra mã phiên bản rồi chọn Nhận phiếu. Mở tin chưa tính là nhận.",
        "Open your named assignment in Shift work, check its revision and accept it.",
    ),
    (
        "bao tri|tao ca|maintenance|create",
        "engineer",
        "?page=ticket",
        "Chọn ống, giờ dừng và giờ cấp lại. Lưu, xác định van rồi mô phỏng.",
        "Pick a pipe, stop and restoration times. Save, isolate and simulate.",
    ),
    (
        "ro ri|canh bao|leak|alert",
        "engineer",
        "?page=alerts",
        "Xem tín hiệu, ghi nhận kiểm tra và xác minh ống trước khi lập phương án.",
        "Inspect signals and verify the pipe before planning.",
    ),
    (
        "duyet|approve",
        "lead",
        "",
        "Đối chiếu phạm vi mất cấp và phương án trước khi duyệt. Trả lại kèm lý do nếu thiếu căn cứ.",
        "Review the outage scope before approving. Return with reasons when evidence is missing.",
    ),
    (
        "giao|assign",
        "lead",
        "",
        "Mở bản đã duyệt, chọn người nhận trong đội và đặt hạn. Chỉ giao lại trước khi nhận.",
        "Choose a member and deadline on the approved revision. Reassign before acceptance.",
    ),
    (
        "anh|photo",
        "field",
        "",
        "Chọn sự kiện đã lưu, chụp ảnh dưới 5 MB rồi lưu riêng. Có thể thử lại khi mạng trở lại.",
        "Select a saved event, attach a photo under 5 MB and retry when online.",
    ),
    (
        "do lai|nghiem thu|chot|recheck|close",
        "lead",
        "",
        "Kiểm tra đã hoàn trả van và đủ điểm đo. Trả lại điểm cần đo kèm lý do hoặc chốt ca.",
        "Check restoration and readings. Return a point with a reason or close the case.",
    ),
    (
        "pdf|in phieu|qr",
        None,
        "?page=history",
        "Mở hồ sơ ca → Hồ sơ PDF → chọn mã và phiên bản để in. QR yêu cầu đăng nhập.",
        "Open the record and PDF library, then pick a version. QR requires sign-in.",
    ),
    (
        "lich su|history",
        None,
        "?page=history",
        "Trong Hồ sơ, chọn nguồn, ngày và mã ống trước khi so sánh.",
        "In History choose the source, dates and pipe before comparing.",
    ),
    (
        "ban do|wntr|map",
        None,
        "?page=map",
        "Kéo thanh giờ trên bản đồ nền. Chọn ống để xem hướng, lưu lượng và áp lực mô phỏng.",
        "Use the normal map timeline and select a pipe for simulated flow and pressure.",
    ),
    (
        "thong bao|push|notification",
        None,
        "",
        "Mở dấu hỏi trên PWA và bật thông báo. Khi từ chối quyền, xem Hộp tin.",
        "Use Help on the PWA to enable notifications or use Inbox.",
    ),
    (
        "",
        None,
        "?page=guide",
        "Chọn Minh họa để xem trọn một ca. Có thể hỏi về bản đồ, giao việc, nhận phiếu hoặc PDF.",
        "Open Guide for a complete walkthrough. Ask about maps, assignments or PDF.",
    ),
]


def answer(db, store, q):
    en = q.language == "en"
    t = lambda a, b: b if en else a
    text = explanation.normalize_question(q.question)
    case = store.get(db, q.case_id) if q.case_id and q.mode != "history" else None
    if q.mode == "case" and q.example and not q.case_id:
        raise HTTPException(422, "Case")
    if case and case["revision"] != q.revision:
        raise HTTPException(409, "Tải lại phiên bản mới")

    def reply(msg, sources, url, provider="local"):
        return dict(
            answer=msg,
            provider=provider,
            as_of=now(),
            sources=sources,
            allowed_links=[url],
            limitations=[t("Chỉ đọc · diễn tập", "Read-only exercise")],
            context_version=case["revision"] if case else "PL12.1",
        )

    if q.mode == "help":
        i, (pattern, role, page, vi, english) = next(
            (i, g)
            for i, g in enumerate(GUIDE)
            if not g[0] or re.search(r"\b(" + g[0] + r")\b", text)
        )
        message = t(vi, english)
        if role and current.get() not in (role, "local"):
            message = t("Thao tác thuộc vai ", "Requires role ") + role + ". " + message
            page = ""
        elif case and i == 0 and stage(case)[1] != "accept":
            message = t(
                "Hiện không có lượt chờ nhận trên phiếu này.",
                "No pending acceptance on this order.",
            )
        return reply(message, [f"PL10.1 · {i + 1}"], "/" + page)
    if q.mode == "case":
        if not case or not case.get("plan_id"):
            raise HTTPException(409, "Chưa có kết quả")
        match = re.search(r"\bn\d+\b", text)
        node = q.node or (
            match[0]
            if match
            else next(
                iter((case.get("work") or {}).get("points", []) or case["priority"]), ""
            )
        )
        body = explanation.Question(
            text=q.question,
            revision=q.revision,
            language=q.language,
            plan_id=q.plan_ids[0] if q.plan_ids else case["plan_id"],
            seconds=q.seconds if q.seconds is not None else case["planned_start"],
            node=node,
            example=q.example,
            remote=q.example and q.remote,
            pair=tuple(q.plan_ids) if len(q.plan_ids) == 2 else None,
            event_id=q.event_id,
        )
        topic, facts = explanation.explain(db, case, body)
        data = explanation.answer(topic, facts, body)
        return reply(
            "\n".join(f["text"] for f in data["facts"]),
            [f["source"] for f in facts],
            "/?page=guide" if q.example else "/?case=" + case["id"],
            data["provider"],
        )
    if q.start and q.end and q.end < q.start:
        raise HTTPException(422, "Khoảng ngày không hợp lệ")
    match = re.search(r"\bp\d+\b", text)

    def period(a, b):
        return insights.summarize(
            db,
            examples=q.example,
            source="example" if q.example else "exercise",
            start=a,
            end=b,
            pipe=q.pipe or (match[0] if match else ""),
        )

    rows = period(q.start, q.end)
    known = [r for r in rows if r["outage"] is not None]
    retries = Counter(n for r in rows for n in r["retries"]).most_common(3)
    msg = (
        f"{len(rows)} "
        + t("ca", "cases")
        + f" · {len(known)} "
        + t("có dự báo", "with forecasts")
    )
    if known:
        msg += f" · {sum(r['outage'] for r in known)} " + t(
            "phút-nút mất cấp", "outage node-minutes"
        )
    measured = sum(r["measured"] or 0 for r in rows)
    if measured:
        msg += f"\n{sum(r['first_pass'] or 0 for r in rows)}/{measured} " + t(
            "điểm đạt lần đầu", "first readings passed"
        )
    if len(known)==1:
        record=known[0]
        times=[node+" "+record["confirmed"][node] for node in record["retries"] if node in record["confirmed"]]
        if times:
            msg+="\n"+t("Xác nhận đạt sau đo lại · ","Passed on recheck · ")+", ".join(times)
        if record["pending_review"]:
            msg+="\n"+t("Cần kiểm tra lại sau đính chính","Follow-up pending")
    if measured and re.search(r"du bao|chenh lech|forecast|sai so|doi chieu", text):
        # Avoid rounding an observation to an unrelated hydraulic time.
        from .workflow import get_frame

        differences = []
        for record in rows:
            if not record["readings"]:
                continue
            plan = store.get(db, record["id"]).get("plan_id")
            for reading in record["readings"]:
                try:
                    frame = get_frame(db, plan, "plan", reading["minute"] * 60)
                except HTTPException:
                    continue
                model = frame["nodes"].get(reading["node"], {}).get("pressure_m")
                if model is not None:
                    differences.append(abs(reading["pressure"] - model))
        msg += (
            "\n"
            + t("Số đo trùng nút và mốc", "Node and time matches")
            + f" · {len(differences)}"
        )
        if differences:
            msg += (
                " · "
                + t("Sai số tuyệt đối trung bình", "Mean absolute error")
                + f" {sum(differences) / len(differences):.2f} m"
            )
    if retries:
        msg += (
            "\n"
            + t("Đo lại", "Rechecks")
            + " · "
            + ", ".join(f"{n} ({k})" for n, k in retries)
        )
    if q.start and q.end and q.start.toordinal() > 1 + (q.end - q.start).days:
        prev = period(
            q.start - (q.end - q.start) - timedelta(days=1), q.start - timedelta(days=1)
        )
        msg += (
            "\n"
            + t("Kỳ trước", "Previous period")
            + f" · {len(prev)} "
            + t("ca", "cases")
        )
    return reply(
        msg,
        ["L-Town · " + ("example" if q.example else "exercise")]
        + [r["pipe"] + " v" + str(r["revision"]) for r in rows[:5]],
        "/?page=history",
    )
