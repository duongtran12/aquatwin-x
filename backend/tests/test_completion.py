# ruff: noqa: F811
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_reading_quality import restored
from backend.tests.test_rehearsal_features import photo
from backend.tests.test_shift import role, send


def test_photo_gate_and_return(api, monkeypatch, tmp_path):
    client, c = restored(api, monkeypatch, tmp_path)
    c["work"]["photo_policy"] = "repair_after"
    with api[1].transaction(True) as db:
        api[1].save(db, c)
    send(
        client,
        c,
        "reading",
        field=True,
        minute=242,
        pressure_m=17,
        supplied=True,
        asset="n1",
    )
    role(client, "lead")
    send(client, c, "close", 409, True, minute=242)
    role(client, "field")
    send(client, c, "finish", 409, True, minute=242)
    base = "/api/cases/" + c["id"]
    repair = next(e for e in c["field"] if e["action"] == "repair")

    def attach(data):
        return client.post(
            base + "/photos",
            data={"event": repair["event_id"], "checksum": "frozen", "kind": "after"},
            files={"photo": ("ok.png", data, "image/png")},
        )

    assert attach(b"invalid").status_code == 422
    first = attach(photo("blue")).raise_for_status().json()["id"]
    assert attach(photo("blue")).json()["id"] == first
    send(client, c, "finish", field=True, minute=242)
    role(client, "lead")
    with api[1].transaction(True) as db:
        db.execute("DELETE FROM field_images WHERE id=?", (first,))
    send(client, c, "close", 409, True, minute=244)
    role(client, "field")
    attach(photo("blue")).raise_for_status()
    role(client, "lead")
    send(client, c, "recheck", field=True, asset="n1", minute=244)
    role(client, "field")
    send(
        client,
        c,
        "reading",
        field=True,
        minute=245,
        asset="n1",
        pressure_m=12,
        supplied=True,
        owner="Lan",
    )
    send(
        client,
        c,
        "reading",
        field=True,
        minute=246,
        asset="n1",
        pressure_m=17,
        supplied=True,
        note="",
    )
    role(client, "lead")
    send(client, c, "close", 409, True, minute=247)
    role(client, "field")
    send(client, c, "finish", field=True, minute=247)
    role(client, "lead")
    send(client, c, "close", field=True, minute=247)
    assert c["state"] == "closed"
    assert [e["pressure_m"] for e in c["field"] if e["action"] == "reading"] == [
        17,
        12,
        17,
    ]
