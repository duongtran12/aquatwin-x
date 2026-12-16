"""Run from a disposable tree with test-users produced by members.py, never on live data."""

import sys
from pathlib import Path

if (
    __name__ != "__main__"
    or not (Path.cwd() / "test-users" / "private.json").is_file()
    or Path.cwd() == Path("/app")
):
    raise SystemExit("Run only inside a disposable QA directory")
sys.path.insert(0, str(Path.cwd()))
import os, json, sqlite3, hashlib, secrets
from pathlib import Path

os.environ.update(
    AQUATWIN_ACCESS_FILE=str(Path("data/ltown-keys.json").resolve()),
    AQUATWIN_MEMBERS=str(Path("test-users/members.db").resolve()),
    AQUATWIN_ORIGIN="http://localhost:8027",
)
codes = json.loads(Path("test-users/private.json").read_text())
codes["admin"] = secrets.token_urlsafe(32)
os.environ["AQUATWIN_ADMIN_DIGEST"] = hashlib.sha256(
    codes["admin"].encode()
).hexdigest()
with sqlite3.connect(os.environ["AQUATWIN_MEMBERS"]) as db:
    db.execute("delete from members where username='admin'")
from pilot import app
from fastapi.testclient import TestClient


def ok(r, code=200):
    if r.status_code != code:
        raise ValueError((r.request.url, r.status_code, r.text[:160]))
    return r.json()


def client(name):
    c = TestClient(app)
    assert (
        ok(c.get("/api/session", headers={"Authorization": "Bearer " + codes[name]}))[
            "username"
        ]
        == name
    )
    return c


ks, lead, lan, bao, view, admin = map(client, codes)
print("admin", ok(admin.get("/api/admin/status"))["engine"])
ok(ks.get("/api/admin/status"), 403)
print("users", len(ok(lead.get("/api/me/team"))))
print("cases", len(ok(ks.get("/api/cases"))))
from datetime import datetime, timedelta, timezone


def uid():
    return secrets.token_hex(10)


def post(user, path, **kw):
    global case
    case = ok(user.post(base + "/" + path, json=dict(revision=case["revision"], **kw)))


case = ok(
    ks.post(
        "/api/cases", json=dict(request_id=uid(), type="maintenance", pipe_id="p123")
    )
)
base = "/api/cases/" + case["id"]
post(ks, "isolation")
post(ks, "plans")
print("simulation", case["state"])
for actor, op in [(ks, "submit"), (lead, "approve")]:
    post(
        actor,
        "decision",
        action=op,
        operator="forged",
        reason="Đã kiểm tra",
        plan_id=case["plan_id"],
    )
assert case["decisions"][-1]["request"]["operator"] == "lead"
work = case["work"]


def common(action):
    return dict(
        action=action,
        checksum=work["checksum"],
        event_id=uid(),
        operator="forged",
        note="diễn tập",
    )


for recipient, receiver, denied in [("lan", lan, bao), ("bao", bao, lan)]:
    post(
        lead,
        "coordination",
        **common("assign"),
        team="L-Town",
        recipient=recipient,
        due=(datetime.now(timezone.utc) + timedelta(hours=2)).isoformat(),
    )
    ok(receiver.get(base))
    ok(denied.get(base), 403)
    assert any(x["case_id"] == case["id"] for x in ok(receiver.get("/api/inbox")))
    prior = [x for x in ok(denied.get("/api/inbox")) if x.get("case_id")==case["id"]]
    assert all(x.get("revoked") and x["task"]=="revoked" and "pipe" not in x for x in prior)
post(bao, "coordination", **common("accept"), reference=case["dispatch"]["event_id"])
print("assignment A/B OK")
for op in ("isolate", "repair", "restore", "reading", "close"):
    if op == "restore":
        import io
        from PIL import Image

        img = io.BytesIO()
        Image.new("RGB", (70, 70), "teal").save(img, "PNG")
        case = ok(
            bao.post(
                base + "/photos",
                data=dict(
                    event=case["field"][-1]["event_id"],
                    checksum=work["checksum"],
                    kind="after",
                ),
                files={"photo": ("test.png", img.getvalue(), "image/png")},
            )
        )["case"]
    if op == "close":
        post(bao,"field",**common("finish"),minute=240)
        pt = work["points"][0]
        post(lead, "field", **common("recheck"), asset=pt, minute=240)
        assert pt in case["progress"]["pending"]
        post(
            bao,
            "field",
            **common("reading"),
            asset=pt,
            minute=241,
            supplied=True,
            pressure_m=18,
        )
        post(bao,"field",**common("finish"),minute=241)
    for asset in (
        [a["valve_id"] for a in work["actions"]]
        if op in ("isolate", "restore")
        else work["points"]
        if op == "reading"
        else [""]
    ):
        post(
            lead if op == "close" else bao,
            "field",
            **common(op),
            asset=asset,
            minute=120 if op == "isolate" else (242 if op == "close" else 240),
            **(dict(supplied=True, pressure_m=25,device="LT-"+asset) if op == "reading" else {}),
        )
print(case["state"], case["revision"])
assert case["state"] == "closed"
assert any(e["action"] == "recheck" for e in case["field"])
invite = ok(
    admin.post("/api/admin/invite", json={"username": "qa-" + uid(), "role": "field"})
)
new = TestClient(app)
hdr = {"Authorization": "Bearer " + invite["code"]}
member = ok(new.get("/api/session", headers=hdr))
ok(TestClient(app).get("/api/session", headers=hdr), 401)
ok(admin.post("/api/admin/revoke/" + member["username"]))
ok(new.get("/api/cases"), 401)
ok(bao.get("/api/cases"))
print("invite revoke OK")
for topic in (
    "bảo trì",
    "cảnh báo",
    "nhận phiếu",
    "duyệt",
    "giao",
    "ảnh",
    "nghiệm thu",
    "PDF",
    "lịch sử",
    "bản đồ",
    "thông báo",
):
    assert ok(ks.post("/api/assistant/query", json=dict(mode="help", question=topic)))[
        "sources"
    ]
for pipe in ["p257", "p123", "p333", "p222", "p444", "p1", "p2", "p3", "p4", "p5"]:
    ans = ok(
        ks.post(
            "/api/assistant/query",
            json=dict(mode="history", question="Số ca " + pipe, example=True),
        )
    )
    if pipe == "p257":
        print(ans["answer"])
        assert "600" in ans["answer"] and "5/6" in ans["answer"]
    print(pipe, ans["sources"][:1])
print(
    "case",
    ok(
        ks.post(
            "/api/assistant/query",
            json=dict(
                mode="case",
                question="so sánh phương án",
                case_id=case["id"],
                revision=case["revision"],
            ),
        )
    )["answer"],
)
ok(
    ks.post(
        "/api/assistant/query",
        json=dict(mode="case", question="pressure", case_id=case["id"], revision=1),
    ),
    409,
)
print("normal", ok(ks.get("/api/normal"))["frame"]["counts"])
ok(ks.get("/api/normal?seconds=1"), 422)
from backend.app.services import normal

old = normal.identity
normal.identity = lambda s: 1 / 0
ok(ks.get("/api/normal"), 503)
normal.identity = old
print("failure path OK")
from io import BytesIO
import pymupdf as fitz, zxingcpp
from PIL import Image
from openpyxl import load_workbook

case = next(c for c in ok(lead.get("/api/cases")) if c["state"] == "closed")
base = "/api/cases/" + case["id"]
catalog = ok(lead.get(base + "/documents"))
print("versions", len(catalog))
for kind in ("DX", "CV", "NT", "TB", "KC"):
    d = next(x for x in catalog if x["kind"] == kind)
    url = "/api/documents/" + d["id"]
    r = lead.get(url)
    if r.status_code != 200:
        raise ValueError(r.text[:250])
    assert r.content == lead.get(url).content
    assert lan.get(url).status_code == 403
    assert view.get(url).status_code == (200 if kind == "TB" else 403)
    Path("../" + kind + ".pdf").write_bytes(r.content)
    doc = fitz.open(stream=r.content, filetype="pdf")
    pix = doc[0].get_pixmap(matrix=fitz.Matrix(3, 3), clip=fitz.Rect(490, 20, 552, 85))
    q = zxingcpp.read_barcode(Image.open(BytesIO(pix.tobytes())))
    assert q and q.text.endswith(d["id"])
    print(kind, len(doc), len(r.content), "QR OK")
    if kind == "KC":
        doc[0].get_pixmap().save("../kc.png")
print(
    load_workbook(
        BytesIO(
            lead.get(
                base + "/report?revision=" + str(case["revision"]) + "&format=xlsx"
            ).content
        )
    ).sheetnames
)

# Delivery is intercepted before any network call.
import pilot
from unittest.mock import patch
from pywebpush import WebPushException
from types import SimpleNamespace

with pilot.accounts() as db:
    session_id = pilot.digest(bao.cookies.get("at_session"))
    db.execute(
        "INSERT OR REPLACE INTO devices VALUES('mock','bao',?,'{}')", (session_id,)
    )
with sqlite3.connect("data/aquatwin_history.db") as db:
    db.execute("UPDATE recipients SET sent='tested'")
    db.execute(
        "UPDATE recipients SET sent='queued' WHERE username='bao' AND message IN (SELECT id FROM inbox WHERE case_id=?)",
        (case["id"],),
    )
with (
    patch.dict(os.environ, {"VAPID_FILE": "mock"}),
    patch(
        "pywebpush.webpush",
        side_effect=WebPushException("Gone", response=SimpleNamespace(status_code=410)),
    ) as sender,
):
    pilot.deliver()
    assert sender.called
with pilot.accounts() as db:
    assert not db.execute("select 1 from devices where endpoint='mock'").fetchone()
print("mock push 410 cleanup OK")
answer = ok(
    lead.post(
        "/api/assistant/query",
        json={"mode": "history", "question": "Đối chiếu dự báo", "pipe": "p123"},
    )
)
assert "Số đo trùng" in answer["answer"]
print("history forecast comparison OK")
