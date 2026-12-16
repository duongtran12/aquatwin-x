import json
from pathlib import Path

from cases import ht, job, other, tc, uid, when


def read(who, name):
    return (
        who.get("cases/" + json.loads(Path(name + ".json").read_text())["id"])
        .raise_for_status()
        .json()
    )


def measure(c, asset, value=17, owner=""):
    return job(
        ht,
        c,
        "reading",
        asset=asset,
        pressure_m=value,
        supplied=True,
        owner=owner,
        minute=240,
    )


c = read(ht, "ready")
print("unsent not yet on server", c["revision"], c["progress"]["pending"])
old = c
c = measure(c, "n347", 12, "to-03")
print(
    "low, named to-03",
    c["progress"]["pending"],
    "gets case?",
    other.get("cases/" + c["id"]).status_code,
    "inbox includes case?",
    c["id"] in other.get("inbox").text,
)
x = ht.post(
    "cases/" + c["id"] + "/field",
    json={
        "revision": old["revision"],
        "action": "reading",
        "minute": 240,
        "event_id": uid(),
        "note": "x",
        "asset": "n347",
        "supplied": True,
        "operator": "to-02",
        "pressure_m": 14,
        "owner": "to-03",
        "checksum": c["work"]["checksum"],
    },
)
print("concurrent stale response", x.status_code, x.json().get("detail"))
c = measure(c, "n347", 12, "no-member")
print("free-text owner", c["progress"]["pending"])
for point in list(c["progress"]["pending"]):
    c = measure(c, point)
print("ready for close", c["progress"]["pending"])
c = job(tc, c, "close", minute=240)
print(
    "closed",
    c["state"],
    "n1=170",
    [
        (e["asset"], e["pressure_m"], e["minute"])
        for e in c["field"]
        if e["action"] == "reading"
    ],
    "photos",
    len(c.get("photo_ids", [])),
)
c = read(ht, "assign")
print("denied before transfer", other.get("cases/" + c["id"]).status_code)
c = job(
    ht,
    c,
    "transfer",
    recipient="to-03",
    completed="x",
    exception="x",
    evidence="x",
    due=when(1),
)
print("open handoff", c["handoff"]["recipient"])
for role, person, action, extra in [
    ("lead", tc, "assign", {"team": "L-Town", "recipient": "to-02", "due": when(2)}),
    (
        "field",
        ht,
        "transfer",
        {
            "completed": "a",
            "exception": "b",
            "evidence": "c",
            "recipient": "to-02",
            "due": when(2),
        },
    ),
]:
    res = person.post(
        "cases/" + c["id"] + "/coordination",
        json=dict(
            operator="x",
            revision=c["revision"],
            event_id=uid(),
            note="a",
            checksum=c["work"]["checksum"],
            action=action,
            **extra,
        ),
    )
    print(role, action, res.status_code, res.json().get("detail"))
print(
    "both work lists",
    [
        (p, c["id"] in w.get("work-items?bucket=mine").text)
        for p, w in [("to-02", ht), ("to-03", other)]
    ],
)
