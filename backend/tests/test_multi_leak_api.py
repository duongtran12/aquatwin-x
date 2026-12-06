from fastapi.testclient import TestClient

from backend.app.dependencies import get_aquatwin_service, get_history_store
from backend.app.main import app
from backend.app.services.aquatwin_service import AquaTwinService
from backend.app.services.history import RunHistoryStore


def test_real_failure_api_returns_each_leak_and_network_total(tmp_path) -> None:
    history = RunHistoryStore(tmp_path / "history.db")
    service = AquaTwinService("real", history_store=history)
    app.dependency_overrides[get_aquatwin_service] = lambda: service
    app.dependency_overrides[get_history_store] = lambda: history
    client = TestClient(app)
    scenario = {
        "leaks": [
            {"leak_id": "A", "pipe_id": "P3", "position_percent": 25, "area": 0.0002, "start_time": 3600, "repair_time": 10800},
            {"leak_id": "B", "pipe_id": "P3", "position_percent": 75, "area": 0.0003, "start_time": 7200, "repair_time": 18000},
        ],
        "duration_seconds": 21600, "time_step_seconds": 3600,
        "detection_time": 7200, "closure_time": 10800,
    }
    try:
        response = client.post("/api/simulations/failure", json={"network_id": "aquatwin_demo", "scenario": scenario})
        recovery = client.post("/api/simulations/what-if", json={
            "network_id": "aquatwin_demo", "scenario": scenario,
            "actions": [{"valve_id": "V_P3_START", "status": "CLOSED"}],
        })
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    result = response.json()
    assert result["runtime"]["mode"] == "real"
    assert set(result["leak_node_ids"]) == {"A", "B"}
    assert len(result["time_steps"][3600 // 3600]["leaks"]) == 2
    assert result["summary"]["total_leakage_volume"] > 0
    assert recovery.status_code == 200
    recovered = recovery.json()
    assert set(recovered["leak_node_ids"]) == {"A", "B"}
    assert len(recovered["recovery"]["summary"]["leaks"]) == 2
