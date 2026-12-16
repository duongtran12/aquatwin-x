# ruff: noqa: F811
from backend.app.access import directory
from backend.tests.test_investigations import PATH, intake
from backend.tests.test_operations import api  # noqa: F401
from backend.tests.test_vh_access import actor


def test_two_rounds_and_ownership(api):
    http, _ = api
    token = directory.set({"Lan": "engineer", "A": "field", "B": "field"})
    try:
        with actor("engineer", "Lan"):
            data = intake(location="Gần n350")
            item = http.post(PATH, json=data).json()
            url = PATH + "/" + item["id"]
            command = {
                "request_id": "visit1",
                "note": "Khảo sát theo tin tại n350",
                "revision": 1,
                "recipient": "A",
                "pipes": ["p256", "p257", "p258"],
                "due": data["due"],
            }
            for changed in (
                {"recipient": "missing"},
                {"pipes": ["z999"]},
                {"pipes": []},
            ):
                assert http.post(
                    url + "/surveys", json={**command, **changed}
                ).status_code in (409, 422)
            assigned = (
                http.post(url + "/surveys", json=command).raise_for_status().json()
            )
            assert assigned == http.post(url + "/surveys", json=command).json()
            visit = assigned["visits"][0]
            sub = "/api/surveys/" + visit["id"]
        with actor("field", "B"):
            assert http.get(sub).status_code == 403
            assert not http.get("/api/inbox").json()
        with actor("field", "A"):
            assert http.get(url).status_code == 403
            assert "sources" not in http.get(sub).json()
            assert http.get("/api/work-items").json()["items"][0]["id"] == visit["id"]
            msg = http.get("/api/inbox").json()[0]
            assert msg["survey_id"] == visit["id"]
            assert (
                http.post("/api/inbox/" + msg["id"] + "/read", json={}).status_code
                == 200
            )
            v = (
                http.post(
                    sub,
                    json={"action": "accept", "revision": 1, "request_id": "accept1"},
                )
                .raise_for_status()
                .json()
            )
            report = {
                "action": "return",
                "revision": v["revision"],
                "request_id": "return1",
                "checked": ["p256"],
                "result": "negative",
                "note": "Đã kiểm tra khu vực đầu",
            }
            assert http.post(sub, json={**report, "checked": ["p1"]}).status_code == 422
            first = http.post(sub, json=report).raise_for_status().json()
            assert first["remaining"] == ["p257", "p258"]
            assert http.post(sub, json=report).json() == first
        with actor("engineer", "Lan"):
            item = http.get(url).json()
            assert item["state"] == "investigating"
            assert not http.get("/api/cases").json()
            again = (
                http.post(
                    url + "/surveys",
                    json={
                        **command,
                        "recipient": "B",
                        "revision": item["revision"],
                        "pipes": first["remaining"],
                        "request_id": "visit2",
                    },
                )
                .raise_for_status()
                .json()
            )
            assert len(again["visits"]) == 2
            sub2 = "/api/surveys/" + again["visits"][1]["id"]
        with actor("field", "A"):
            assert http.get(sub2).status_code == 403
        with actor("field", "B"):
            http.post(
                sub2, json={"action": "accept", "revision": 1, "request_id": "accept2"}
            ).raise_for_status()
            http.post(
                sub2,
                json={
                    **report,
                    "request_id": "return2",
                    "checked": ["p257"],
                    "result": "suspect",
                    "candidate": "p257",
                    "note": "Biên nhận BB-02",
                },
            ).raise_for_status()
        with actor("engineer", "Lan"):
            item = http.get(url).json()
            assert item["visits"][1]["candidate"] == "p257"
            assert not http.get("/api/cases").json()
    finally:
        directory.reset(token)
