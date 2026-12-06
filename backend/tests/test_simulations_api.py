from typing import Any

from fastapi.testclient import TestClient

from backend.app.dependencies import get_aquatwin_service
from backend.app.main import app


class FakeAquaTwinService:
    def run_baseline(self, request: Any) -> dict[str, Any]:
        return {"scenario": "baseline", "network_id": request.network_id}

    def run_failure(self, request: Any) -> dict[str, Any]:
        return {
            "scenario": "pipe_leak",
            "pipe_id": request.scenario.pipe_id,
        }

    def run_manual_recovery(self, request: Any) -> dict[str, Any]:
        return {
            "scenario": "manual_recovery",
            "action_count": len(request.actions),
        }


client = TestClient(app)


def setup_function() -> None:
    app.dependency_overrides[get_aquatwin_service] = FakeAquaTwinService


def teardown_function() -> None:
    app.dependency_overrides.clear()


def test_runs_baseline_endpoint() -> None:
    response = client.post(
        "/api/simulations/baseline",
        json={"network_id": "aquatwin_demo"},
    )

    assert response.status_code == 200
    assert response.json()["scenario"] == "baseline"


def test_runs_failure_endpoint() -> None:
    response = client.post(
        "/api/simulations/failure",
        json={
            "network_id": "aquatwin_demo",
            "scenario": {
                "pipe_id": "P3",
                "leak_area": 0.0005,
                "start_time": 7200,
                "end_time": 43200,
            },
        },
    )

    assert response.status_code == 200
    assert response.json()["pipe_id"] == "P3"


def test_rejects_invalid_failure_time_range() -> None:
    response = client.post(
        "/api/simulations/failure",
        json={
            "network_id": "aquatwin_demo",
            "scenario": {
                "pipe_id": "P3",
                "leak_area": 0.0005,
                "start_time": 7200,
                "end_time": 3600,
            },
        },
    )

    assert response.status_code == 422

def test_timed_scenario_accepts_repair_alias_and_rejects_invalid_sequence() -> None:
    from pydantic import ValidationError
    from backend.app.schemas.requests import LeakScenarioPayload

    payload = LeakScenarioPayload(
        pipe_id="P3", leak_area=0.0005, start_time=3600,
        repair_time=18000, detection_time=7200, closure_time=10800,
        duration_seconds=28800, time_step_seconds=1800,
    )
    assert payload.to_domain().repair == 18000
    assert payload.end_time == 18000

    try:
        LeakScenarioPayload(
            pipe_id="P3", leak_area=0.0005, start_time=3600,
            repair_time=18000, detection_time=10800, closure_time=7200,
        )
    except ValidationError:
        pass
    else:
        raise AssertionError("An out-of-order timeline was accepted")


def test_one_point_list_runs_with_legacy_simulator() -> None:
    response = client.post("/api/simulations/failure", json={
        "network_id": "aquatwin_demo",
        "scenario": {"leaks": [{"leak_id": "L1", "pipe_id": "P3", "position_percent": 25, "area": 0.0005, "start_time": 7200, "repair_time": 43200}]},
    })

    assert response.status_code == 200
    assert response.json()["pipe_id"] == "P3"


def test_multiple_points_validate_and_failure_route_accepts_them() -> None:
    from backend.app.schemas.requests import LeakScenarioPayload

    points = [
        {"leak_id": "L1", "pipe_id": "P3", "position_percent": 25, "area": 0.0002, "start_time": 3600, "repair_time": 10800},
        {"leak_id": "L2", "pipe_id": "P4", "position_percent": 75, "area": 0.0003, "start_time": 7200, "repair_time": 14400},
    ]
    payload = LeakScenarioPayload(leaks=points, duration_seconds=21600, time_step_seconds=3600, detection_time=7200, closure_time=10800)
    assert len(payload.to_domain().leaks) == 2

    response = client.post("/api/simulations/failure", json={"scenario": payload.model_dump()})
    assert response.status_code == 200
    assert response.json()["pipe_id"] == "P3"

    recovery = client.post("/api/simulations/what-if", json={
        "scenario": payload.model_dump(),
        "actions": [{"valve_id": "V_P3_START", "status": "CLOSED"}],
    })
    assert recovery.status_code == 200
    assert recovery.json()["action_count"] == 1
