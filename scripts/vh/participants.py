"""Score only complete anonymized VH23 forms. Never count blanks as failures."""

import csv
import sys
from pathlib import Path
from statistics import median

PEOPLE = {f"N{i:02d}" for i in range(1, 6)}


def rows(folder, name):
    with (folder / f"vh23-{name}.csv").open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def number(row, key, maximum=None):
    s = row[key]
    if not s or not s.isdecimal() or (maximum is not None and int(s) > maximum):
        raise ValueError(f"{row['ma']} · {key} cần số hợp lệ")
    return int(s)


def evaluate(folder):
    observations = rows(folder, "quan-sat")
    answers = rows(folder, "giai-thich")
    if sorted((r["ma"], r["ca"]) for r in observations) != sorted(
        (p, c) for p in PEOPLE for c in "AB"
    ):
        raise ValueError("Cần đủ 5 mã, mỗi mã 2 ca riêng biệt")
    if sorted(r["ma"] for r in answers) != sorted(PEOPLE):
        raise ValueError("Kiểm tra mã phiếu giải thích")
    ct = mh = 0
    counts = []
    for person in sorted(PEOPLE):
        records = [r for r in observations if r["ma"] == person]
        if sorted(r["thu_tu"] for r in records) != ["1", "2"]:
            raise ValueError("Cần ghi đúng thứ tự hai lượt")
        passed = []
        for r in records:
            success = number(r, "hoan_thanh", 1)
            identified = number(r, "dung_nguoi_va_buoc", 1)
            delay = number(r, "giay_nhan_dien")
            hints = number(r, "so_lan_tro_giup")
            passed.append(success and identified and delay <= 15 and hints == 0)
            for k in ("giay_thao_tac", "giay_cho", "so_lan_nhap_lai"):
                number(r, k)
        counts.append(sum(number(r, "so_hanh_dong") for r in records))
        ct += all(passed)
    for r in answers:
        correct = sum(number(r, f"cau_{i}", 1) for i in range(1, 5))
        hints = number(r, "so_lan_tro_giup")
        mh += correct >= 3 and hints == 0
    return ct, mh, median(counts)


if __name__ == "__main__":
    try:
        a, b, n = evaluate(Path(sys.argv[1]))
    except (ValueError, KeyError, FileNotFoundError) as exc:
        raise SystemExit(f"Chờ xác minh · {exc}") from exc
    print(f"CT14 cá nhân {a}/5 · MH16 {b}/5 · Trung vị hành động A+B {n}")
    print("Đối chiếu lượt phối hợp, thiết bị, bản sao và số nền riêng.")
