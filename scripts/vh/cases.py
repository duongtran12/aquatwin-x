"""Baseline probes for version 3beea5a. Only run inside a disposable sandbox."""

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import httpx

if (
    not Path("web/test-users/private.json").exists()
    or "van-hanh" not in Path.cwd().parts
):
    raise RuntimeError("Use output/van-hanh/<run>")


def client(n):
    c = httpx.Client(
        base_url="http://127.0.0.1:8137/api/", timeout=180, trust_env=False
    )
    code = json.loads(Path("web/test-users/private.json").read_text())[n]
    c.get("session", headers={"Authorization": "Bearer " + code}).raise_for_status()
    return c


def uid():
    return uuid4().hex


def send(who, path, **kw):
    r = who.post(path, json=kw)
    if r.status_code != 200:
        print(r.status_code, r.text[:180])
    return r.raise_for_status().json()


def when(h):
    return (datetime.now(UTC) + timedelta(hours=h)).isoformat()


def exercise():
    r = send(ks, "replays", mode="exercise")
    for i in range(r["count"]):
        r = send(ks, "replays/" + r["id"] + "/tick", index=i)
        if r.get("detected_at") is not None:
            break
    return r


def verify(r, pipe):
    return send(
        ks,
        "alerts/" + r["id"] + "/verification",
        decision="confirmed",
        pipe_id=pipe,
        note="?",
        operator="ky-su",
    )


def job(who, c, action, **kw):
    return send(
        who,
        "cases/"
        + c["id"]
        + (
            "/coordination"
            if action in ["transfer", "assign", "accept", "notice"]
            else "/field"
        ),
        operator="demo",
        revision=c["revision"],
        checksum=c["work"]["checksum"],
        action=action,
        note="test",
        event_id=uid(),
        **kw,
    )


def prepare():
    c = verify(exercise(), "p257")
    for path in ["isolation", "plans"]:
        c = send(ks, "cases/" + c["id"] + "/" + path, revision=c["revision"])
    for who, action in [(ks, "submit"), (tc, "approve")]:
        c = send(
            who,
            "cases/" + c["id"] + "/decision",
            operator="test",
            action=action,
            reason="test",
            revision=c["revision"],
            plan_id=c["plan_id"],
        )
    return c


def stage(c):
    c = job(tc, c, "assign", team="L-Town", recipient="to-02", due=when(4))
    c = job(ht, c, "accept", reference=c["dispatch"]["event_id"])
    for a, t in [("isolate", 120), ("repair", 235), ("restore", 240)]:
        c = job(
            ht,
            c,
            a,
            minute=t,
            asset=c["work"]["actions"][0]["valve_id"] if a != "repair" else "",
        )
    return c


ks, tc, ht, other = map(client, ["ky-su", "truong-ca", "to-02", "to-03"])
if __name__ == "__main__":
    r = exercise()
    c = verify(r, "p123")
    print(
        "exercise p257 -> p123 accepted",
        c["pipe_id"],
        c["area"],
        c["position_percent"],
        c["start_time"],
    )
    v = {
        "decision": "confirmed",
        "pipe_id": "p257",
        "note": "correct",
        "operator": "ky-su",
    }
    print(
        "reverify", ks.post("alerts/" + r["id"] + "/verification", json=v).status_code
    )
    change = {
        k: c[k]
        for k in [
            "type",
            "revision",
            "start_time",
            "area",
            "position_percent",
            "request_id",
            "verified_by",
            "notes",
        ]
    }
    change["pipe_id"] = "p257"
    print("correct draft", ks.patch("cases/" + c["id"], json=change).status_code)
    req = {
        "type": "maintenance",
        "pipe_id": "p123",
        "origin": "2026-12-17T00:00:00+07:00",
    }
    a = send(ks, "cases", **req, request_id=uid())
    b = send(ks, "cases", **req, request_id=uid())
    print("same time, same pipe different drafts", a["id"] != b["id"])
    u = send(
        ks,
        "emergencies",
        request_id=uid(),
        source="phone",
        operator="ks",
        recipient="zz-no-such-person",
        note="help",
        occurred=when(-1),
    )
    print(
        "urgent missing user in done", u["id"] in ks.get("work-items?bucket=done").text
    )
    print(
        "urgent leaked to both field accounts",
        [u["id"] in w.get("work-items?bucket=done").text for w in (ht, other)],
    )
    c = stage(prepare())
    print("ready for mobile", c["revision"], c["work"]["points"])
    Path("ready.json").write_text(json.dumps(c))
    c = prepare()
    Path("assign.json").write_text(json.dumps(c))
    print("ready for assign", c["revision"])
