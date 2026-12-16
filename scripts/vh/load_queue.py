"""Disposable scaling exercise using the same cases and permissions before and after."""

import json
import shutil
import sqlite3
import sys
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from time import perf_counter
from types import SimpleNamespace

import numpy as np
import psutil

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from backend.app.access import current, person
from backend.app.services.operations import Operations, encode
from backend.app.services.shift import queue


def bench(tag):
    here = Path.cwd()
    assert here.parent == ROOT / "output/van-hanh" and tag in {"before", "after"}
    seed = here.parent / "VH17/web/data/aquatwin_history.db"
    out = {}
    proc = psutil.Process()
    for n in [100, 500, 1000]:
        file = here / (tag + str(n) + ".db")
        if file.exists():
            raise FileExistsError(file)
        shutil.copyfile(seed, file)
        with closing(sqlite3.connect(file)) as db, db:
            db.row_factory = sqlite3.Row
            rows = [
                json.loads(r[0])
                for r in db.execute("SELECT payload FROM operation_cases")
            ]
            sample = [
                next(c for c in rows if c["state"] == state)
                for state in ("closed", "draft")
            ]
            db.execute("DELETE FROM operation_cases")
            for i in range(n):
                key = f"{i:06d}-bench"
                case = {
                    **sample[i % 2],
                    "id": key,
                    "request_id": key,
                    "scope_team": "other" if i % 5 == 0 else "L-Town",
                }
                db.execute(
                    "INSERT INTO operation_cases VALUES(?,?,?,NULL,?,?)",
                    (key, key, key, case["revision"], encode(case)),
                )
        store = Operations(SimpleNamespace(database_path=file), None)

        def one(role="engineer", user="ky-su", bucket="mine", cursor=0, store=store):
            current.set(role)
            person.set(user)
            start = perf_counter()
            page = queue(store, bucket, "", "", "", cursor, 10)
            elapsed = (perf_counter() - start) * 1000
            assert not any(
                x["id"].endswith("-bench") and int(x["id"][:6]) % 5 == 0
                for x in page["items"]
            )
            page.pop("as_of")
            return elapsed, page

        out[n] = {}
        for role, user in [
            ("engineer", "ky-su"),
            ("lead", "truong-ca"),
            ("field", "to-03"),
            ("viewer", "xem"),
        ]:
            out[n][user] = [
                one(role, user, b, c)[1]
                for b in ("mine", "done", "waiting")
                for c in (0, 10)
            ]
        for sessions in [1, 5, 10]:
            start = perf_counter()
            proc.cpu_percent()
            with ThreadPoolExecutor(sessions) as pool:
                timing = [r[0] for r in pool.map(lambda _: one(), range(sessions * 4))]
            print(
                tag,
                n,
                sessions,
                len(timing),
                "p50,p95 ms",
                np.percentile(timing, [50, 95]).round(1),
                "CPU%",
                proc.cpu_percent(),
                "RSS MiB",
                round(proc.memory_info().rss / 2**20, 1),
                "DB MiB",
                round(file.stat().st_size / 2**20, 2),
                "seconds",
                round(perf_counter() - start, 2),
                "errors 0",
                flush=True,
            )
    reference = here / "before-pages.json"
    target = here / (tag + "-pages.json")
    target.write_text(encode(out), encoding="utf8")
    if tag == "after":
        assert reference.read_bytes() == target.read_bytes()
        print("identical 72 role/bucket pages and counts")


if __name__ == "__main__":
    bench(sys.argv[1])
