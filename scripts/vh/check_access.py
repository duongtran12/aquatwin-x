"""Pilot upgrade checks. Use only on a copy of the VH01 data."""

import json
import sqlite3
from hashlib import sha256
from pathlib import Path

from cases import client, ht, ks, other, tc, uid, when

db_path = Path("web/data/aquatwin_history.db")
manifest = json.loads(Path("baseline.json").read_text())
viewer = client("xem")
second = client("ky-su-2")
for _ in range(2):
    reviews = tc.get("work-items/review").raise_for_status().json()
    assert len(reviews) == 3, reviews
    assert sorted(r["original"] for r in reviews) == [
        "no-member",
        "to-03",
        "zz-no-such-person",
    ]
    for actor in (ht, other, viewer, ks):
        assert actor.get("work-items/review").status_code == 403
    with sqlite3.connect(db_path) as db:
        assert (
            db.execute(
                "select count(*) from work_migrations where name='VH02'"
            ).fetchone()[0]
            == 1
        )
        for t in (
            "operation_cases",
            "operation_replays",
            "operation_events",
            "documents",
            "field_images",
        ):
            assert db.execute("SELECT COUNT(*) FROM " + t).fetchone()[0] == manifest[t]
    for key in ("ready", "assign"):
        doc = manifest[key]
        url = "documents/" + doc["document"]
        assert (
            sha256(tc.get(url).raise_for_status().content).hexdigest() == doc["sha256"]
        )
        assert viewer.get(url).status_code == 403
        assert viewer.get(url + "?metadata=true").status_code == 403
    print("Rows, legacy reconciliation, 2 PDF hashes and viewer denials OK")

key = tc.get("documents/" + manifest["ready"]["document"] + "?metadata=true").json()[
    "case_id"
]
base = "cases/" + key
forbidden = [base, base + "/photos", base + "/documents", base + "/report?revision=1"]
for path in forbidden:
    assert other.get(path).status_code == 403, path
assert (
    other.post(
        "assistant/query", json={"mode": "case", "question": "Kết quả", "case_id": key}
    ).status_code
    == 403
)
catalog = tc.get(base + "/documents").raise_for_status().json()
public = next(x for x in catalog if x["kind"] == "TB")
assert (
    viewer.get("documents/" + public["id"])
    .raise_for_status()
    .content.startswith(b"%PDF")
)
# An old referral without a resolution remains open, even if the external recipient was invalid.
for actor in (viewer, ht, other, ks, tc):
    buckets = {
        tab: actor.get("work-items", params={"bucket": tab, "kind": "emergency"})
        .raise_for_status()
        .text
        for tab in ("mine", "waiting", "done")
    }
    assert "zz-no-such-person" not in buckets["done"]
    assert any("zz-no-such-person" in value for value in buckets.values()) == (
        actor is tc
    )
print("Historical urgency, photos, reports, assistant, QR, notice PDF OK")

body = {
    "request_id": uid(),
    "operator": "spoof",
    "note": "private-" + uid(),
    "source": "test",
    "recipient": "to-02",
    "occurred": when(-1),
}
for _ in range(2):
    event = ks.post("emergencies", json=body).raise_for_status().json()
    assert event["created_by"] == event["operator"] == "ky-su"
with sqlite3.connect(db_path) as db:
    assert (
        db.execute(
            "SELECT count(*) FROM work_audit WHERE object_id=?", (event["id"],)
        ).fetchone()[0]
        == 1
    )
for actor in (ks, tc, ht, other, viewer, second):
    found = any(
        body["note"]
        in actor.get("work-items", params={"bucket": tab, "query": event["id"]}).text
        for tab in ("mine", "waiting", "done")
    )
    assert found == (actor in (ks, tc))
print("Forwarding access, retry and attribution OK")

with sqlite3.connect("web/test-users/members.db") as db:
    db.execute("UPDATE teams SET team='Other' WHERE username='ky-su-2'")
try:
    assert second.get("cases").raise_for_status().json() == []
    assert second.get(base).status_code == 403
    assert second.get("documents/" + public["id"]).status_code == 403
    assert (
        second.get("plans/" + tc.get(base).json()["plan_id"] + "/impact").status_code
        == 403
    )
    assert all(r["team"] == "Other" for r in second.get("me/team").json())
    with sqlite3.connect("web/test-users/members.db") as db:
        db.execute("UPDATE members SET enabled=0 WHERE username='ky-su-2'")
    for path in ("session", "work-items", "cases"):
        assert second.get(path).status_code == 401
finally:
    with sqlite3.connect("web/test-users/members.db") as db:
        db.execute("UPDATE teams SET team='L-Town' WHERE username='ky-su-2'")
        db.execute("UPDATE members SET enabled=1 WHERE username='ky-su-2'")
print("Changed team and disabled member denied on refresh")
