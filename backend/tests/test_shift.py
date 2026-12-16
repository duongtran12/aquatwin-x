"""Real SQLite, pinned network, isolated role tests for operations after approval."""
import pytest
from fastapi import HTTPException
from backend.app.api.operations import compute, slots
from backend.app.services.workflow import document
from simulation.ltown.options import search
from uuid import uuid4
from datetime import datetime, timedelta, timezone
from backend.tests.test_operations import api
from simulation.ltown.config import MAINTENANCE, write
from backend.app.access import ROLES


def role(client, name):
    client.headers["Authorization"] = "Bearer test-" + name


def prepare(api, monkeypatch, tmp_path):
    client, store = api
    write(tmp_path/"demo-roles.json", {k:"test-"+k for k in ROLES})
    monkeypatch.setenv("AQUATWIN_ACCESS_FILE", str(tmp_path/"demo-roles.json"))
    role(client, "engineer")
    c = client.post("/api/cases",json=dict(MAINTENANCE,request_id=uuid4().hex)).raise_for_status().json()
    return client, store, c


def approved(api, monkeypatch, tmp_path):
    client, store, c = prepare(api, monkeypatch, tmp_path)
    c.update(state="approved",work=dict(checksum="frozen",actions=[
        dict(valve_id=k,before="OPEN",status="CLOSED") for k in ("v1","v2")],
        points=["n1"],required_m=15,end=14400))
    with store.transaction(True) as db:
        store.save(db,c)
    return client,c


def send(client,c,action,status=200,field=False,**kwargs):
    path="/api/cases/"+c["id"]+("/field" if field else "/coordination")
    body=dict(action=action,revision=c["revision"],event_id=uuid4().hex,checksum="frozen",
              operator="Lan",note="exercise")
    body.update(kwargs)
    r=client.post(path,json=body)
    assert r.status_code==status, r.text[:240]
    if status==200:
        c.clear()
        c.update(r.json())
    return body


due=(datetime.now(timezone.utc)+timedelta(hours=4)).isoformat()


def receive(client,c):
    role(client,"lead")
    issued=send(client,c,"assign",recipient="Lan",team="A",due=due)
    role(client,"field")
    send(client,c,"accept",reference=issued["event_id"])


def test_queue_and_roles(api,monkeypatch,tmp_path):
    client,store,c=prepare(api,monkeypatch,tmp_path)
    for i in range(9):
        client.post("/api/cases",json=dict(MAINTENANCE,request_id=str(i))).raise_for_status()
    path="/api/work-items"
    p=client.get(path+"?limit=5&query=P123").json()
    q=client.get(path+"?limit=5&cursor=5").json()
    assert p["next_cursor"]==5 and q["next_cursor"] is None
    assert len({v["id"] for v in p["items"]+q["items"]})==10
    assert all("work" not in v and "frames" not in v for v in p["items"])
    assert not client.get(path+"?kind=returned").json()["items"]
    c["state"] = "returned"
    with store.transaction(True) as db:
        store.save(db, c)
    assert [r["id"] for r in client.get(path+"?kind=returned").json()["items"]] == [c["id"]]
    for r in ("viewer","field","lead"):
        role(client,r)
        assert not client.get(path).json()["items"]
        send(client,c,"assign",409 if r=="lead" else 403,checksum="",recipient="Lan",team="A",due=due)
    role(client,"engineer")
    z=dict(source="crew",operator="Lan",recipient="Lead",occurred="2026-01-10T10:00:00+07:00",
           request_id="u",note="urgent")
    for i in range(2):
        client.post("/api/emergencies",json=z).raise_for_status()
    assert client.get(path+"?bucket=done").json()["counts"]["done"]==0
    assert len(client.get(path+"?kind=emergency").json()["items"])==1
    assert len(client.get("/api/cases").json())==10


def test_old_case_and_receipt(api,monkeypatch,tmp_path):
    client,c=approved(api,monkeypatch,tmp_path)
    role(client,"field")
    send(client,c,"isolate",409,True,asset="v1",minute=120)
    role(client,"lead")
    first=send(client,c,"assign",recipient="Lan",team="A",due=due)
    send(client,c,"assign",409,recipient="Lan",team="A",due=due,revision=first["revision"])
    second=send(client,c,"assign",recipient="Lan",team="B",due=due)
    role(client,"field")
    send(client,c,"accept",409,reference=first["event_id"])
    accepted=send(client,c,"accept",reference=second["event_id"])
    rev=c["revision"]
    send(client,c,**accepted)
    assert c["revision"]==rev
    send(client,c,"transfer",recipient="Chi",due=due,completed="received",exception="none",evidence="sheet")
    send(client,c,"isolate",409,True,minute=120,asset="v1")
    send(client,c,"receive",409,reference=c["handoff"]["event_id"])
    send(client,c,"receive",operator="Chi",reference=c["handoff"]["event_id"])
    send(client,c,"isolate",field=True,minute=120,asset="v1")
    send(client,c,"stuck",field=True,minute=121,asset="v2")
    send(client,c,"repair",409,True,minute=122)
    send(client,c,"replan",field=True,minute=122)
    assert c["needs_reconciliation"] and not c.get("dispatch") and c["superseded"]
    role(client,"engineer")
    url="/api/cases/"+c["id"]+"/isolation"
    assert client.post(url,json=dict(revision=c["revision"])).status_code==409
    send(client,c,"reconcile",checksum="",evidence="Inspected, initial state confirmed")
    assert not c["needs_reconciliation"]


def test_extend_review_close(api,monkeypatch,tmp_path):
    client,c=approved(api,monkeypatch,tmp_path)
    receive(client,c)
    for asset in ["v1","v2"]:
        send(client,c,"isolate",field=True,asset=asset,minute=120)
    send(client,c,"extend",field=True,expected_end=300,minute=224)
    role(client,"lead")
    assert client.get("/api/work-items").json()["items"][0]["task"]=="notice"
    role(client,"field")
    send(client,c,"repair",field=True,minute=298)
    for asset in ["v1","v2"]:
        send(client,c,"restore",field=True,asset=asset,minute=300)
    send(client,c,"reading",field=True,minute=301,asset="n1",supplied=True,pressure_m=17)
    role(client,"lead")
    send(client,c,"close",409,True,minute=303)
    send(client,c,"notice",channel="internal")
    role(client,"field")
    send(client,c,"finish",field=True,minute=302)
    role(client,"lead")
    send(client,c,"close",field=True,minute=303)
    assert c["state"]=="closed"


def test_overnight_clock(api,monkeypatch,tmp_path):
    client,_,c=prepare(api,monkeypatch,tmp_path)
    data=dict(MAINTENANCE,origin="2026-11-30T20:00:00+07:00",request_id="overnight",
              planned_start=3600,planned_end=25200,duration=43200)
    assert client.post("/api/cases",json=data).status_code==200
    for origin in ["bad","2026-11-30T20:00:00Z","2026-11-30T20:03:00+07:00"]:
        assert client.post("/api/cases",json=dict(data,origin=origin)).status_code==422
    item=client.get("/api/work-items?day=2026-11-30").json()["items"][0]
    assert item["planned"]=="2026-11-30T21:00:00+07:00"


@pytest.mark.parametrize("restoring", [False, True])
def test_stuck_before_isolation_or_during_restore(api, monkeypatch, tmp_path, restoring):
    client, c = approved(api, monkeypatch, tmp_path)
    receive(client, c)
    if restoring:
        for valve in ("v1", "v2"):
            send(client, c, "isolate", field=True, asset=valve, minute=120)
        send(client, c, "repair", field=True, minute=200)
        send(client, c, "restore", field=True, asset="v2", minute=201)
    send(client, c, "stuck", field=True, asset="v1", minute=202)
    send(client, c, "restore" if restoring else "isolate", 409, True, asset="v1", minute=203)
    send(client, c, "replan", field=True, minute=204)
    assert "v1" in c["unavailable"] and c["needs_reconciliation"]
    assert c["last_dispatch"]["accepted"] and not c.get("work")
    assert c["field"][-2]["action"] == "stuck"


def test_emergency_when_busy_and_case_rollback(api, monkeypatch, tmp_path):
    client, store, case = prepare(api, monkeypatch, tmp_path)
    with slots, slots, pytest.raises(HTTPException) as busy:
        data = dict(source="team", operator="Lan", recipient="lead", request_id="busy",
                    occurred="2026-01-10T10:00:00+07:00", note="exercise")
        assert client.post("/api/emergencies", json=data).status_code == 200
        compute(store, case)
    assert busy.value.status_code == 429
    with pytest.raises(RuntimeError, match="interrupted"), store.transaction(True) as db:
        store.save(db, dict(case, state="pending"))
        raise RuntimeError("interrupted")
    with store.transaction() as db:
        restored = store.get(db, case["id"])
    assert restored["state"] == "draft" and restored["revision"] == case["revision"]
    assert client.get("/api/work-items?bucket=done&kind=emergency").json()["counts"]["done"] == 0
    assert client.get("/api/work-items?bucket=mine&kind=emergency").json()["items"][0]["task"]=="forwarded"


def test_overnight_notice_preserves_forecast_and_review():
    case = dict(
        origin="2026-11-30T20:00:00+07:00", id="123456", pipe_id="p123",
        type="maintenance", extended_until=480, notice_due=True,
        work=dict(start=3600, end=25200, groups=[
            dict(start=3600, end=7200, status="weak", nodes=["n1"]),
            dict(start=7200, end=25200, status="out", nodes=["n2"]),
        ]),
    )
    notice = document(case, "notice")
    assert "30/11/2026 21:00 – 01/12/2026 03:00" in notice
    assert "Nước yếu · n1" in notice and "Mất nước · n2" in notice
    assert "Nội bộ" in notice and "01/12/2026 04:00" in notice
    assert "Cần rà soát lại" in notice and "Chưa có dự báo" in notice
    case.update(notice_due=False, notice_review=dict(operator="Anh", channel="nội bộ", at="03:10"))
    reviewed = document(case, "notice")
    assert "Cần rà soát lại" not in reviewed and "Anh · nội bộ · 03:10" in reviewed


def test_ga_bounded_search_reports_tested_subset():
    # Search contract only. Real impact values are verified separately on L-Town.
    calls = []
    def score(start, selected):
        calls.append((start, tuple(selected)))
        return [len(selected)]

    result = search(dict(planned_start=7200, standby=list("abcd")), None, score, budget=8)
    assert result["method"] == "GA" and result["space"] == 16
    assert result["evaluated"] == len(set(calls)) == len(calls) == 8


def test_csv_switches_workers_and_rejects_missing_frames(api):
    import json
    import zlib
    from concurrent.futures import ThreadPoolExecutor
    from backend.app.services.reports import node_csv

    _, store = api
    report = dict(case=dict(revision=4), assumptions="exercise",
                  summary=dict(run_id="test", case_id="case", times=[0, 300]))
    frame = dict(nodes={"n1": dict(status="ok", connected=True, pressure_m=18,
                                    requested_m3_s=0.1, delivered_m3_s=0.1)})
    packed = zlib.compress(json.dumps(frame).encode())
    with store.transaction(True) as db:
        db.execute("INSERT INTO operation_frames VALUES('test','plan',0,?)", (packed,))
    with pytest.raises(HTTPException) as failed:
        node_csv(store, report)
    assert failed.value.status_code == 409
    with store.transaction(True) as db:
        db.execute("INSERT INTO operation_frames VALUES('test','plan',300,?)", (packed,))
    stream = node_csv(store, report)
    assert "forecast_at" in next(stream) and "00:00" in next(stream)
    with ThreadPoolExecutor(max_workers=1) as pool:
        assert "00:05" in pool.submit(next, stream).result()
    assert list(stream) == []
