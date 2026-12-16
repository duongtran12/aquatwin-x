# ruff: noqa: F811
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_shift import approved, receive, role, send


def restored(api, monkeypatch, tmp_path, points=("n1",)):
    client, c = approved(api, monkeypatch, tmp_path)
    c["work"]["points"] = list(points)
    with api[1].transaction(True) as db:
        api[1].save(db, c)
    receive(client, c)
    for v in ("v1", "v2"):
        send(client, c, "isolate", field=True, minute=120, asset=v)
    send(client, c, "repair", field=True, minute=230)
    for v in ("v1", "v2"):
        send(client, c, "restore", field=True, minute=240, asset=v)
    return client, c


def test_spike_then_correction(api, monkeypatch, tmp_path):
    client, c = restored(api, monkeypatch, tmp_path)
    data = dict(field=True, minute=242, asset="n1", supplied=True)
    high = send(client, c, "reading", pressure_m=170, **data)
    assert "n1" in c["progress"]["pending"]
    role(client, "lead")
    send(client, c, "close", 409, True, minute=250)
    role(client, "field")
    send(client, c, "reading", 409, pressure_m=17, corrects="old", **data)
    send(
        client,
        c,
        "reading",
        pressure_m=17,
        corrects=high["event_id"],
        note="Đã đối chiếu ảnh máy đo",
        **data,
    )
    assert not c["progress"]["pending"]
    assert [e["pressure_m"] for e in c["field"][-2:]] == [170, 17]
    assert c["progress"]["effective"]["n1"] == c["field"][-1]["event_id"]


def test_multiple_instruments_and_delay(api, monkeypatch, tmp_path):
    client, c = restored(api, monkeypatch, tmp_path, ["n1", "n2", "n3"])

    def read(point, minute, pressure, device, status=200, **kw):
        return send(
            client,
            c,
            "reading",
            status,
            True,
            minute=minute,
            asset=point,
            supplied=kw.pop("supplied", True),
            pressure_m=pressure,
            device=device,
            owner="Lan",
            **kw,
        )

    read("n1", 239, 17, "A", 409)
    read("n1", 242, 12, "A")
    read("n2", 242, 15, "A", 409)
    read("n2", 242, 15, "B", operator="Chi")
    read("n3", 1445, 20, "C", supplied=False)
    assert set(c["progress"]["pending"]) == {"n1", "n3"}
    read("n1", 245, 17, "A", 409)
    read("n1", 245, 17, "A", time_reason="Gửi muộn do mất mạng")
    assert c["progress"]["last"] == 1445
    assert list(c["progress"]["pending"]) == ["n3"]
    read("n3", 1445, 16, "C", time_reason="Đo lại cùng phút")
    assert not c["progress"]["pending"]
