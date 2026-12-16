"""Each PDF refers to one immutable operation event, geometry and image set."""

from datetime import datetime
from hashlib import sha256
from io import BytesIO
import json, os
from uuid import uuid4
from xml.sax.saxutils import escape
from fastapi import HTTPException, Response
from backend.app.access import current, person, same_unit
from . import workflow
from .shift import LOCAL, stage

TITLES = {
    "DX": "Phiếu đề xuất phương án",
    "CV": "Phiếu công việc",
    "TB": "Thông báo gián đoạn cấp nước",
    "NT": "Biên bản nghiệm thu",
    "KC": "Báo cáo kết thúc ca",
}


def initialize(db):
    db.execute("""CREATE TABLE IF NOT EXISTS documents(
      id TEXT PRIMARY KEY,case_id TEXT,revision INTEGER,kind TEXT,state TEXT,issued TEXT,
      photos TEXT,pdf BLOB,sha TEXT, UNIQUE(case_id,revision,kind))""")
    db.execute(
        "CREATE TABLE IF NOT EXISTS document_access(id TEXT,actor TEXT,at INTEGER)"
    )


def capture(db, c):
    if not c.get("plan_id"):
        return
    initialize(db)
    state = c["state"]
    kinds = []
    if state in ("simulated", "pending", "returned", "approved"):
        kinds.append("DX")
    if c.get("work"):
        kinds.append("CV")
        if state == "approved" or c.get("notice_due") or c.get("notice_review"):
            kinds.append("TB")
        if (
            state == "closed"
            or stage(c)[1] == "close"
            or (c.get("field") or [{}])[-1].get("action") == "recheck"
        ):
            kinds.append("NT")
        if state == "closed":
            kinds.append("KC")
    for k in kinds:
        photos = []
        if k in ("CV", "NT", "KC"):
            photos = [
                row[0]
                for row in db.execute(
                    "SELECT id FROM field_images WHERE case_id=? AND checksum=? ORDER BY rowid",
                    (c["id"], c["work"]["checksum"]),
                )
            ]
        db.execute(
            "INSERT OR IGNORE INTO documents VALUES(?,?,?,?,?,?,?,NULL,NULL)",
            (
                uuid4().hex,
                c["id"],
                c["revision"],
                k,
                state,
                c["updated_at"],
                json.dumps(photos),
            ),
        )


def document_access(db, store, key):
    if current.get() != "viewer":
        store.get(db, key)
        return
    row = db.execute("SELECT payload FROM operation_cases WHERE id=?", (key,)).fetchone()
    if not row or not same_unit(json.loads(row[0])):
        raise HTTPException(403, "Internal")


def validity(db,row):
    data=json.loads(db.execute("SELECT payload FROM operation_cases WHERE id=?",(row["case_id"],)).fetchone()[0])
    rev=row["revision"]
    approved=[a for a in data.get("amendments",[]) if a["decision"]=="approve"]
    return {"withdrawn":rev<=data.get("withdrawn_through",0),"suspended":bool(data.get("stop_review")),
            "replaced_by":next((a["version"] for a in approved if a["proposal"]["revision"]==rev),None),
            "replaces":next((a["proposal"]["revision"] for a in approved if a["version"]==rev),None)}


def catalog(store, key):
    with store.transaction(True) as db:
        document_access(db, store, key)
        initialize(db)
        for row in db.execute(
            "SELECT snapshot FROM operation_events WHERE case_id=? AND revision NOT IN (SELECT revision FROM documents WHERE case_id=?)",
            (key, key),
        ):
            capture(db, json.loads(row[0]))
        return [
            dict(row, title=TITLES[row["kind"]],**validity(db,row))
            for row in db.execute(
                "SELECT id,case_id,revision,kind,state,issued,sha FROM documents WHERE case_id=? ORDER BY revision DESC,kind",
                (key,),
            )
            if current.get() != "viewer" or row["kind"] == "TB"
        ]


def read(store, identifier, metadata):
    with store.transaction() as db:
        initialize(db)
        row = db.execute(
            """SELECT d.*,e.snapshot FROM documents d JOIN operation_events e
            ON e.case_id=d.case_id AND e.revision=d.revision WHERE d.id=?""",
            (identifier,),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Không thấy tài liệu")
        document_access(db, store, row["case_id"])
        if current.get() == "viewer" and row["kind"] != "TB":
            raise HTTPException(403, "Internal")
        if metadata:
            return dict(
                id=identifier,
                **validity(db,row),
                case_id=row["case_id"],
                kind=row["kind"],
                revision=row["revision"],
            )
        data = row["pdf"]
        if not data:
            c = json.loads(row["snapshot"])
            summary = workflow.summary_for(db, c)
            geo = workflow.get_frame(db, c["plan_id"], "geometry", 0)
            photos = [
                db.execute(
                    "SELECT thumbnail,kind,asset,event_id FROM field_images WHERE id=?",
                    (p,),
                ).fetchone()
                for p in json.loads(row["photos"])
            ]
            if not all(photos):
                raise HTTPException(409, "Thiếu ảnh gốc")
            data = render(row, c, summary, geo, photos)
    with store.transaction(True) as db:
        document_access(db, store, row["case_id"])
        db.execute(
            "UPDATE documents SET pdf=?,sha=? WHERE id=? AND pdf IS NULL",
            (data, sha256(data).hexdigest(), identifier),
        )
        data, stamp = db.execute(
            "SELECT pdf,sha FROM documents WHERE id=?", (identifier,)
        ).fetchone()
        if sha256(data).hexdigest() != stamp:
            raise HTTPException(409, "Sai mã kiểm tra PDF")
        db.execute(
            "INSERT INTO document_access VALUES(?,?,unixepoch())",
            (identifier, person.get() or current.get()),
        )
    name = f"{row['kind']}-{row['case_id'][:8]}-v{row['revision']}.pdf"
    return Response(
        data,
        media_type="application/pdf",
        headers={
            "Cache-Control": "private,no-store",
            "ETag": '"' + stamp + '"',
            "Content-Disposition": f'inline; filename="{name}"',
        },
    )


def schematic(geo, c, s, public):
    from reportlab.graphics.shapes import Drawing, Line, Circle, Rect, String
    from reportlab.lib.colors import HexColor as color

    d = Drawing(510, 148)
    nodes = {n["id"]: (n["x"], n["y"]) for n in geo["nodes"]}
    pipes = {p["id"]: p for p in geo["links"]}
    focus = pipes[c["pipe_id"]]
    ends = [focus["source"], focus["target"]]
    affected = set(s["intervals"])
    valves = []
    for a in s["actions"]:
        p = pipes[a["link_id"]]
        valves.append(p["target" if a.get("endpoint") == "end" else "source"])
    for off, ids, label in [
        (0, list(nodes), "L-Town  /  Toàn mạng"),
        (208, ends + valves + list(affected), "Chi tiết  /  " + c["pipe_id"]),
    ]:
        width = 198 if not off else 302
        xs, ys = zip(*(nodes[i] for i in ids))
        scale = min(
            (width - 38) / max(1, max(xs) - min(xs)), 92 / max(1, max(ys) - min(ys))
        )

        def pos(i):
            x, y = nodes[i]
            return off + width / 2 + (x - (max(xs) + min(xs)) / 2) * scale, 66 + (
                y - (max(ys) + min(ys)) / 2
            ) * scale

        d.add(
            Rect(
                off,
                0,
                width,
                146,
                rx=6,
                ry=6,
                fillColor=color("#F1F7FA"),
                strokeColor=None,
            )
        )
        d.add(
            String(
                off + 10,
                129,
                label,
                fontName="ATB",
                fontSize=9,
                fillColor=color("#163C52"),
            )
        )
        for p in geo["links"]:
            a, b = pos(p["source"]), pos(p["target"])
            if all(off + 3 < x < off + width - 3 and 4 < y < 122 for x, y in [a, b]):
                d.add(
                    Line(
                        *a,
                        *b,
                        strokeColor=color("#91BCCF"),
                        strokeWidth=0.55 if not off else 1.4,
                    )
                )
        for i in affected:
            d.add(Circle(*pos(i), 2.6, fillColor=color("#EF981F"), strokeColor=None))
        d.add(
            Line(
                *pos(ends[0]),
                *pos(ends[1]),
                strokeColor=color("#D54836"),
                strokeWidth=3,
            )
        )
        if off:
            if not public:
                for i in valves:
                    d.add(
                        Circle(
                            *pos(i),
                            4,
                            strokeColor=color("#007064"),
                            fillColor=color("#D6FFF1"),
                            strokeWidth=2,
                        )
                    )
            for j, i in enumerate(ends):
                x, y = pos(i)
                d.add(
                    String(x - 10, y + (7 if j else -13), i, fontName="ATB", fontSize=8)
                )
    return d


def render(row, c, s, geo, photos):
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.lib import colors
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.utils import ImageReader
    from reportlab.platypus import (
        SimpleDocTemplate,
        Paragraph,
        Table,
        TableStyle,
        Spacer,
        Image,
    )
    import qrcode, matplotlib
    from pathlib import Path

    for font, suffix in [("AT", ""), ("ATB", "-Bold")]:
        if font not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(
                TTFont(
                    font,
                    str(
                        Path(matplotlib.get_data_path())
                        / "fonts"
                        / "ttf"
                        / ("DejaVuSans" + suffix + ".ttf")
                    ),
                )
            )
    kind = row["kind"]
    public = kind == "TB"
    code = f"{kind} · {c['id'][:8].upper()} · v{c['revision']}"
    output = BytesIO()
    doc = SimpleDocTemplate(
        output,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=106,
        bottomMargin=55,
        title=TITLES[kind] + " | " + code,
        author="AquaTwin-X",
    )
    origin = os.getenv(
        "AQUATWIN_ORIGIN",
        os.getenv("AQUATWIN_CORS_ORIGINS", "http://localhost:5173").split(",")[0],
    ).rstrip("/")
    qr = BytesIO()
    qrcode.make(origin + "/?document=" + row["id"]).save(qr, format="PNG")
    color = colors.HexColor
    ink = color("#11354A")
    green = color("#00786D")

    def header(p, doc):
        p.setFillColor(ink)
        p.roundRect(36, 757, 522, 61, 9, fill=1, stroke=0)
        p.setFillColor(color("#49D6D0"))
        p.circle(60, 787, 10, fill=1, stroke=0)
        p.setFillColor(ink)
        p.circle(60, 790, 5, fill=1, stroke=0)
        p.setFillColor(colors.white)
        p.setFont("ATB", 10)
        p.drawString(81, 796, "AquaTwin-X     /     L-TOWN     /     DIỄN TẬP")
        p.setFont("ATB", 16)
        p.drawString(81, 771, TITLES[kind])
        p.drawImage(ImageReader(qr), 494, 761, 53, 53)
        p.setFillColor(ink)
        p.setFont("AT", 8)
        p.drawString(41, 31, code + "   •   QR tra cứu phiên bản sau đăng nhập")
        p.drawRightString(553, 31, "Nội bộ     /     Trang " + str(p.getPageNumber()))

    flow = []

    def para(txt, bold=False, size=9):
        return Paragraph(
            escape(str(txt)),
            ParagraphStyle(
                "p",
                fontName="ATB" if bold else "AT",
                fontSize=size,
                leading=size + 4,
                textColor=green if bold else ink,
                splitLongWords=True,
            ),
        )

    def title(txt):
        flow.extend([Spacer(1, 8), para(txt, True, 11), Spacer(1, 4)])

    def table(rows, widths):
        t = Table(
            [[para(x, i == 0, 8) for x in cells] for i, cells in enumerate(rows)],
            colWidths=widths,
            repeatRows=1,
            splitInRow=1,
        )
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), color("#DDF3F1")),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [colors.white, color("#F2F7FA")],
                    ),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        flow.append(t)

    dt = lambda t: workflow.display_time(c, t)
    event = (
        datetime.fromisoformat(row["issued"])
        .astimezone(LOCAL)
        .strftime("%d/%m/%Y %H:%M")
    )
    work = c.get("work") or {}
    log = [e for e in c.get("field", []) if e["checksum"] == work.get("checksum")]
    readings = [e for e in log if e["action"] == "reading"]
    status = {
        "simulated": "Dự thảo",
        "returned": "Trả lại",
        "pending": "Chờ duyệt",
        "approved": "Đã duyệt",
        "active": "Đang thực hiện",
        "closed": "Hoàn thành",
    }[c["state"]]
    if kind == "NT" and c["state"] != "closed":
        status = (
            "Yêu cầu đo lại"
            if log and log[-1]["action"] == "recheck"
            else "Chờ nghiệm thu"
        )
    table(
        [
            ["Mã tài liệu", "Thời điểm tạo · UTC+7", "Trạng thái"],
            [code, event, "Bản nháp · chưa phát hành" if public else status],
        ],
        [172, 165, 173],
    )
    title(
        ("Bảo trì" if c["type"] == "maintenance" else "Sửa rò")
        + "  /  "
        + c["pipe_id"]
        + "     •     "
        + dt(c["planned_start"])
        + " – "
        + dt(c.get("extended_until", c["planned_end"] // 60) * 60)
    )
    if c.get("stop_review"):
        title("TẠM DỪNG · chờ đối chiếu hiện trạng")
    if not public:
        for a in c.get("amendments",[]):
            if a["decision"]!="approve":
                continue
            p=a["proposal"]
            title(f"Phụ lục đính chính v{a['version']} · bản gốc v{p['revision']}")
            table([["Người lập","Căn cứ và nội dung","Duyệt"],
                   [p["by"],p["reason"]+" · "+p["evidence"],a["review"]["by"]]], [105,300,105])
            if p["reading"]:
                title(f"{p['asset']} · {p['previous']} → {p['pressure_m']} m · " +
                      ("có nước" if p["supplied"] else "không có nước"))
        if c.get("followup"):
            title("Kết luận cần kiểm tra lại")
        approved = next(
            (
                e["request"]["operator"]
                for e in reversed(c.get("decisions", []))
                if e["request"]["action"] == "approve"
                and e["request"]["plan_id"] == c["plan_id"]
            ),
            None,
        )
        table(
            [
                ["Người lập", "Người duyệt", "Người nhận / thực hiện"],
                [
                    c.get("author") or c.get("verified_by") or "Chưa ghi",
                    approved or "Chưa duyệt",
                    (c.get("dispatch") or {}).get("recipient", "Chưa giao"),
                ],
            ],
            [170] * 3,
        )
    flow.extend(
        [
            Spacer(1, 8),
            schematic(geo, c, s, public),
            para(
                "Đỏ · đoạn sửa     Cam · nút chịu ảnh hưởng"
                + ("" if public else "     Xanh lục · vị trí van giả định")
                + "     /     Sơ đồ mô hình",
                False,
                8,
            ),
        ]
    )
    title("Phạm vi dự kiến" if public else "Dự báo WNTR   /   " + c["plan_id"][:10])
    if not public:
        rows = [
            [
                "Trạng thái",
                "Mất nước tối đa (nút)",
                "Yếu tối đa (nút)",
                "Thất thoát (m³)",
            ]
        ]
        for phase, m in s["comparison"].items():
            rows.append(
                [
                    {
                        "plan": "Phương án",
                        "failure": "Sự cố",
                        "baseline": "Bình thường",
                    }.get(phase, phase),
                    m["peak_out"],
                    m["peak_weak"],
                    round(m["loss_m3"], 2),
                ]
            )
        table(rows, [121, 146, 115, 128])
    groups = work.get("groups", [])
    if groups:
        table(
            [["Khoảng thời gian", "Tình trạng", "Nút trong mô hình"]]
            + [
                [
                    dt(g["start"]) + " – " + dt(g["end"]),
                    {"out": "Mất nước", "weak": "Nước yếu"}.get(
                        g["status"], g["status"]
                    ),
                    ", ".join(g["nodes"]),
                ]
                for g in groups
            ],
            [155, 98, 257],
        )
    elif public:
        flow.append(
            para(
                "Chưa ghi nhận nhóm gián đoạn trong dự báo. Cần đối chiếu hiện trường trước khi phát hành."
            )
        )
    if public:
        title("Đầu mối tiếp nhận")
        flow.append(
            para(
                "Trưởng ca L-Town · Chưa có địa chỉ khách hàng đã xác minh. Thời gian trên là dự kiến trong diễn tập. Không phát hành cho cư dân."
            )
        )
    if kind in ("DX", "CV", "KC"):
        title("Kiểm tra cô lập và hoàn trả")

        def done(op, id):
            return (
                "Đã ghi"
                if any(e["action"] == op and e["asset"] == id for e in log)
                else "Chưa ghi"
            )

        table(
            [["Mã van", "Ban đầu → dự kiến", "Cô lập", "Hoàn trả"]]
            + [
                [
                    a["valve_id"],
                    a["before"] + " → " + a["status"],
                    done("isolate", a["valve_id"]),
                    done("restore", a["valve_id"]),
                ]
                for a in s["actions"]
            ],
            [150, 150, 105, 105],
        )
        if work:
            flow.append(para("Điểm kiểm tra · " + ", ".join(work["points"])))
    if kind == "DX":
        options = [
            o for o in c.get("options", []) if not o.get("reason") and o.get("score")
        ]
        if options:
            table(
                [["Phương án", "Mốc dừng", "Phút-nút mất cấp", "Số thao tác"]]
                + [
                    [
                        o["plan_id"][:10],
                        dt(o["planned_start"]),
                        o["score"][0],
                        o["score"][3],
                    ]
                    for o in options
                ],
                [130, 125, 155, 100],
            )
        flow.append(para(c.get("notes") or "Chưa có ghi chú của kỹ sư"))
        for e in c.get("decisions", []):
            if e["request"]["plan_id"] == c["plan_id"]:
                flow.append(
                    para(e["request"]["operator"] + " · " + e["request"]["reason"])
                )
    if kind in ("CV", "NT", "KC"):
        from .outcomes import outcome,line
        metrics=outcome(c,s)
        title("Đối chiếu · L-Town · diễn tập")
        flow.append(para(line(metrics)))
        flow.append(para("Giờ đạt là mốc đo xác nhận. Giờ chốt " + str(metrics["closed_at"] or "—") +
                         " · Hồ sơ khảo sát " + str(metrics["investigation"] or "—")))
        flow.append(para("Nhật ký gốc theo thời điểm ghi. Xem phụ lục nếu có đính chính."))
        from .measurement import status as grade
        title(
            f"Đo hiện trường   /   Yêu cầu {work['required_m']:g} m   /   {len(readings) - len(set(e['asset'] for e in readings))} lần đo lại"
        )
        if readings:
            table(
                [["Mốc", "Nút", "Áp lực (m)", "Kết quả", "Người đo"]]
                + [
                    [
                        dt(e["minute"] * 60),
                        e["asset"],
                        e["pressure_m"],
                        "Đạt"
                        if grade(work,e)=="pass"
                        else "Đo lại",
                        e["operator"],
                    ]
                    for e in readings
                ],
                [122, 72, 84, 85, 147],
            )
        else:
            flow.append(para("Chưa có số đo."))
        if log:
            title("Nhật ký thực hiện")
            table(
                [["Mốc", "Bước", "Người ghi", "Ghi nhận"]]
                + [
                    [
                        dt(e["minute"] * 60),
                        {
                            "repair": "Sửa xong",
                            "isolate": "Cô lập",
                            "restore": "Hoàn trả",
                            "reading": "Đo",
                            "extend": "Gia hạn",
                            "recheck": "Trả đo lại",
                            "finish": "Tổ đã gửi đủ",
                            "close": "Chốt",
                            "stuck": "Van kẹt",
                        }.get(e["action"], e["action"])
                        + " "
                        + e["asset"],
                        e["operator"],
                        e["note"],
                    ]
                    for e in log
                ],
                [104, 120, 99, 187],
            )
        for img, k, asset, event_id in photos:
            flow.append(
                Table(
                    [
                        [
                            Image(BytesIO(img), 145, 90, kind="proportional"),
                            para(
                                {
                                    "before": "Trước",
                                    "after": "Sau",
                                    "meter": "Đồng hồ",
                                }.get(k, k)
                                + " · "
                                + asset
                                + " · "
                                + event_id
                            ),
                        ]
                    ],
                    colWidths=[164, 346],
                )
            )
        if work:
            flow.append(para("Mã kiểm tra phiếu · " + work["checksum"], False, 7))
    doc.build(flow, onFirstPage=header, onLaterPages=header)
    return output.getvalue()


def workbook(report):
    from openpyxl import Workbook

    file = BytesIO()
    book = Workbook()
    sheet = book.active
    sheet.title = "WNTR"
    c = report["case"]
    sheet.append(
        [
            "Mã ca",
            "Phiên bản",
            "Ống",
            "Mốc",
            "Mất nước (nút)",
            "Yếu (nút)",
            "Thất thoát (m³)",
        ]
    )
    for phase, x in report["summary"]["comparison"].items():
        sheet.append(
            [
                c["id"],
                c["revision"],
                c["pipe_id"],
                phase,
                x["peak_out"],
                x["peak_weak"],
                x["loss_m3"],
            ]
        )
    metrics=report["outcome"]
    review=book.create_sheet("Đối chiếu")
    review.append(["L-Town", metrics["source"],"Phiên bản",metrics["revision"]])
    review.append(["WNTR phút-nút",metrics["outage"],"Đạt lần đầu",f"{metrics['first_pass']}/{metrics['measured']}"])
    review.append(["Chốt",metrics["closed_at"],"Cập nhật",metrics["updated_at"]])
    review.append(["Chưa đo",metrics["missing"],"Tin",metrics["investigation"]])
    review.append(["Nút","Giờ xác nhận đạt","Phút đo","Áp lực (m)","Kết quả","Phụ lục"])
    for value in metrics["readings"]:
        review.append([value["node"],metrics["confirmed"].get(value["node"]),value["minute"],
                       value["pressure"],value["quality"],value["amendment"]])
    log = book.create_sheet("Đo hiện trường")
    log.append(["Nút", "Phút", "Áp lực (m)", "Có nước"])
    for e in c.get("field", []):
        if e["action"] == "reading" and e["checksum"]==(c.get("work") or {}).get("checksum"):
            log.append([e["asset"], e["minute"], e["pressure_m"], e["supplied"]])
    for sheet in book:
        sheet.freeze_panes = "A2"
        for col in sheet.columns:
            sheet.column_dimensions[col[0].column_letter].width = 22
    book.save(file)
    return Response(
        file.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


def issue_pending(store, stop):
    """Drain saved snapshots in small batches, even after a service restart."""
    from .monitor import note
    from time import monotonic

    failed = {}
    while not stop.wait(4):
        try:
            with store.transaction() as db:
                initialize(db)
                ids = [
                    r[0]
                    for r in db.execute(
                        "SELECT id FROM documents WHERE pdf IS NULL ORDER BY rowid"
                    )
                ]
            for key in [k for k in ids if failed.get(k, 0) <= monotonic()][:4]:
                if stop.is_set():
                    return
                try:
                    read(store, key, False)
                    failed.pop(key, None)
                    note("document", "ok")
                except Exception as exc:
                    failed[key] = monotonic() + 120
                    note("document", type(exc).__name__)
        except Exception as exc:
            note("document", type(exc).__name__)
