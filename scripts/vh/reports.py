"""Run only against a disposable copy of the completed VH10 cases."""

import csv
import json
from io import BytesIO, StringIO
from pathlib import Path
from uuid import uuid4

import httpx
import pymupdf
import zxingcpp
from openpyxl import load_workbook
from PIL import Image


def user(name):
    api = httpx.Client(
        base_url="http://127.0.0.1:8137/api/", timeout=90, trust_env=False
    )
    token = json.loads(Path("web/test-users/private.json").read_text())[name]
    assert api.get("session", headers={"Authorization": "Bearer " + token}).is_success
    return api


lead = user("truong-ca")
ks = user("ky-su")
other = user("to-03")
c = next(
    e
    for e in lead.get("cases").json()
    if e["pipe_id"] == "p257" and e["state"] == "closed"
)
base = "cases/" + c["id"]


def ok(response):
    response.raise_for_status()
    return response.json()


def metrics():
    items = ok(lead.get("insights?source=exercise&pipe=p257"))
    assert len(items) == 1
    return items[0]


def check():
    r = metrics()
    assert (r["outage"], r["first_pass"], r["measured"], r["confirmed"]["n350"]) == (
        600,
        5,
        6,
        "04:05",
    )
    assert not r["coverage"] or r["coverage"]["connections"] is None
    report = base + "/report?revision=" + str(c["revision"])
    assert other.get(report).status_code == 403
    result = ok(lead.get(report))["outcome"]
    assert all(r[k] == v for k, v in result.items())
    book = load_workbook(BytesIO(lead.get(report + "&format=xlsx").content))
    sheet = book["Đối chiếu"]
    assert sheet["B2"].value == 600 and sheet["D2"].value == "5/6"
    assert any(row[0] == "n350" and row[1] == "04:05" for row in sheet.values)
    stream = lead.get(report + "&format=csv").content.decode("utf-8-sig")
    point = next(e for e in csv.DictReader(StringIO(stream)) if e["node"] == "n350")
    assert [
        point[k]
        for k in (
            "forecast_outage_node_min",
            "first_pass_points",
            "measured_points",
            "confirmed_at_node",
        )
    ] == ["600", "5", "6", "04:05"]
    answer = ok(
        lead.post(
            "assistant/query",
            json={"mode": "history", "question": "Số ca p257", "pipe": "p257"},
        )
    )
    assert (
        all(x in answer["answer"] for x in ("600", "5/6", "04:05"))
        and answer["sources"]
    )
    print("v", c["revision"], "History JSON CSV XLSX assistant", answer["answer"])


check()

docs = ok(lead.get(base + "/documents"))
for kind in ("DX", "CV", "TB", "NT", "KC"):
    d = next(x for x in docs if x["kind"] == kind)
    url = "documents/" + d["id"]
    raw = lead.get(url).raise_for_status().content
    assert raw == lead.get(url).content and other.get(url).status_code == 403
    pdf = pymupdf.open(stream=raw, filetype="pdf")
    pix = pdf[0].get_pixmap(
        matrix=pymupdf.Matrix(3, 3), clip=pymupdf.Rect(490, 20, 552, 85)
    )
    assert zxingcpp.read_barcode(Image.open(BytesIO(pix.tobytes()))).text.endswith(
        d["id"]
    )
    print(kind, len(pdf), "QR, bytes, permissions OK")
original = raw
if not c.get("amendments"):
    for action, actor in (("propose", ks), ("approve", lead)):
        c = ok(
            actor.post(
                base + "/changes",
                json={
                    "revision": c["revision"],
                    "action": action,
                    "event_id": uuid4().hex,
                    "evidence": "BB-17",
                    "reason": "Bổ sung nguồn cho ca diễn tập",
                },
            )
        )
    assert original == lead.get(url).content
    check()
    d = next(x for x in ok(lead.get(base + "/documents")) if x["kind"] == "KC")
    raw = lead.get("documents/" + d["id"]).raise_for_status().content
text = " ".join(page.get_text() for page in pymupdf.open(stream=raw, filetype="pdf"))
assert all(x in text for x in ("600", "5/6", "04:05", "Phụ lục"))
print("Annex and close PDF OK")
