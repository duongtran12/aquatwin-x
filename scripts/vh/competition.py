"""Bounded, localhost-only pilot competition test with real WNTR."""

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from time import perf_counter, sleep
from uuid import uuid4

import httpx
import numpy as np
import psutil

assert Path.cwd().name.startswith("VH20")
api = httpx.Client(base_url="http://127.0.0.1:8137/api/", trust_env=False, timeout=240)
code = json.loads(Path("web/test-users/private.json").read_text())["ky-su"]
api.get("session", headers={"Authorization": "Bearer " + code}).raise_for_status()


def iso():
    case = (
        api.post(
            "cases",
            json={"request_id": uuid4().hex, "type": "maintenance", "pipe_id": "p123"},
        )
        .raise_for_status()
        .json()
    )
    path = "cases/" + case["id"]
    return path, api.post(
        path + "/isolation", json={"revision": case["revision"]}
    ).raise_for_status().json()["revision"]


def run(data):
    start = perf_counter()
    path, rev = data
    res = api.post(path + "/plans", json={"revision": rev})
    if res.status_code == 429:
        assert res.headers["Retry-After"] == "10"
    else:
        res.raise_for_status()
    return res.status_code, res.json().get("plan_id"), round(perf_counter() - start, 2)


def pdf(_):
    start = perf_counter()
    assert api.get(doc).raise_for_status().content.startswith(b"%PDF")
    return (perf_counter() - start) * 1000


cases = [iso() for _ in range(3)]
closed = next(i for i in api.get("cases").json() if i["state"] == "closed")
doc = "documents/" + next(
    d["id"]
    for d in api.get("cases/" + closed["id"] + "/documents").json()
    if d["kind"] == "KC"
)
server = next(
    p
    for p in psutil.process_iter()
    if p.name().lower() == "python.exe"
    and "VH20web" in p.cmdline()
    and "Python312" in p.exe()
)
server.cpu_percent()
with ThreadPoolExecutor(10) as pool:
    for n in (1, 5, 10):
        lat = list(pool.map(pdf, range(n * 3)))
        print("cached PDF ms", n, np.percentile(lat, [50, 95]), flush=True)
    batch = [pool.submit(run, c) for c in (cases[0], cases[0], cases[1])]
    sleep(1)
    busy = run(cases[2])
    start = perf_counter()
    alert = api.post(
        "emergencies",
        json={
            "request_id": uuid4().hex,
            "source": "QA",
            "operator": "ks",
            "recipient": "lead",
            "occurred": datetime.now(UTC).isoformat(),
            "note": "Diễn tập WNTR bận",
        },
    )
    alert.raise_for_status()
    print(
        "busy", busy, "urgent ms", round((perf_counter() - start) * 1000, 1), flush=True
    )
    rss = []
    while not all(f.done() for f in batch):
        rss.append(server.memory_info().rss)
        sleep(0.2)
    results = [f.result() for f in batch]
    print(
        "plans",
        results,
        "RSS MiB",
        round(max(rss) / 2**20, 1),
        "CPU%",
        server.cpu_percent(),
        flush=True,
    )
    assert busy[0] == 429 and results[0][1] == results[1][1] != results[2][1]
    print("retry", run(cases[2]))
