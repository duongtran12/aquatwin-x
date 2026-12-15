from fastapi.testclient import TestClient

from backend.app.config import get_settings
from backend.app.main import app


client = TestClient(app)


def test_health_check() -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["version"] == "1.0.0"
    assert response.json()["build_commit"] == get_settings().aquatwin_build_commit
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"


def test_cors_accepts_dashboard_origin() -> None:
    origin = get_settings().cors_origins[0]
    response = client.options(
        "/api/health",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization, content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_cors_rejects_unknown_origin() -> None:
    response = client.options(
        "/api/health",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_root_exposes_release_metadata() -> None:
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["version"] == "1.0.0"
    assert response.json()["build_commit"] == get_settings().aquatwin_build_commit
    assert response.json()["docs"] == "/docs"


def test_runtime_health_check_exposes_effective_mode() -> None:
    response = client.get("/api/health/runtime")

    assert response.status_code == 200
    assert response.json()["runtime"]["effective_mode"] in {"real", "demo", "unavailable"}
    assert "wntr_available" in response.json()["runtime"]
    assert response.json()["version"] == "1.0.0"

