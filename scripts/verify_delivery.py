"""Check a check_delivery.cjs output directory. Requires PyMuPDF."""
import argparse
import base64
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

import pymupdf


def validate(folder, entry):
    pipe = entry["pipe"]

    def get(name):
        return folder / f"{pipe}-{name}"

    report = json.loads(get("report.json").read_text(encoding="utf-8"))
    case = report["case"]
    assert case["id"] == entry["id"] and case["state"] == "closed"
    assert report["history"][-1] == case
    assert entry["plan"] == report["summary"]["run_id"] == case["plan_id"]
    assert {v["actor"] for v in report["history"]} == {"engineer", "lead", "field"}
    assert hashlib.sha256(base64.b64decode(report["inputs"]["inp_base64"])).hexdigest() == case["versions"]["inp_hash"]
    for name in ("work", "notice"):
        document = get(name + ".txt").read_text(encoding="utf-8")
        assert pipe in document and "van giả định" in document
        if name == "work":
            assert entry["checksum"] in document
        for group in case["work"]["groups"]:
            assert all(n in document for n in group["nodes"])
    counts = Counter()
    pairs = set()
    with get("report.csv").open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            assert row["run_id"] == entry["plan"] and row["case_id"] == entry["id"]
            assert "mô phỏng" in row["source"]
            t = int(row["time_s"])
            key = (t, row["node"])
            assert key not in pairs
            pairs.add(key)
            counts[t, row["status"]] += 1
    assert len(pairs) == 782 * 73
    for t, trend in zip(report["summary"]["times"], report["summary"]["trends"]["plan"], strict=True):
        assert sum(trend.values()) == 782
        assert all(counts[t, k] == v for k, v in trend.items())
    with pymupdf.open(get("report.pdf")) as pdf:
        text = " ".join(p.get_text() for p in pdf)
        assert len(pdf) >= 2 and all(s in text for s in (
            "Nhật ký diễn tập", "Duyệt diễn tập", "Chốt ca", pipe, "van giả định", "mô phỏng"))
        for i, page in enumerate(pdf):
            assert all(b[0] >= 0 and b[2] <= page.rect.width and b[3] <= page.rect.height
                       for b in page.get_text("blocks"))
            page.get_pixmap().save(get(f"print-{i+1}.png"))
        print(pipe, "PDF pages", len(pdf), "CSV rows", len(pairs), "out at 02:00", counts[7200, "out"],
              "JSON revisions", len(report["history"]), "work and notice OK")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("folder", type=Path)
    folder = cli.parse_args().folder
    cases = json.loads((folder / "checks.json").read_text(encoding="utf-8"))["cases"]
    assert [c["pipe"] for c in cases] == ["p257", "p123"]
    for entry in cases:
        validate(folder, entry)
