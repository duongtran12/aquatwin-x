"""Run after verify_release.py in the same disposable QA copy."""

import json
import os
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

assert "van-hanh" in Path.cwd().parts and Path("test-users/private.json").is_file()
sys.path.insert(0, str(Path.cwd()))
for variable in list(os.environ):
    if variable.startswith(("AWS_", "GEMINI_", "AQUATWIN_")):
        del os.environ[variable]
os.environ.update(
    AQUATWIN_ORIGIN="http://localhost:8027",
    AQUATWIN_MEMBERS=str(Path("test-users/members.db").resolve()),
    AQUATWIN_BLIND="1",
    AQUATWIN_GEMINI_ENABLED="0",
    AWS_EC2_METADATA_DISABLED="true",
)
from pilot import app

ks = TestClient(app)
token = json.loads(Path("test-users/private.json").read_text())["ks"]
ks.get("/api/session", headers={"Authorization": "Bearer " + token}).raise_for_status()
with (
    patch("backend.app.services.replay.load_model", side_effect=FileNotFoundError),
    patch(
        "backend.app.services.explanation.gemini_select",
        side_effect=AssertionError("External call"),
    ),
):
    assert ks.post("/api/replays", json={"mode": "exercise"}).status_code == 503
    report = (
        ks.post(
            "/api/investigations",
            json={
                "request_id": uuid4().hex,
                "note": "Có tiếng ồn cần kiểm tra",
                "occurred": datetime.now(UTC).isoformat(),
                "source": "resident",
                "due": (datetime.now(UTC) + timedelta(hours=1)).isoformat(),
            },
        )
        .raise_for_status()
        .json()
    )
    assert report["state"] == "unlocated" and not report.get("pipe_id")
    maintenance = (
        ks.post(
            "/api/cases",
            json={"request_id": uuid4().hex, "type": "maintenance", "pipe_id": "p123"},
        )
        .raise_for_status()
        .json()
    )
    assert maintenance["state"] == "draft"
    result = (
        ks.post(
            "/api/assistant/query",
            json={
                "mode": "history",
                "question": "Số ca p123",
                "pipe": "p123",
                "remote": True,
            },
        )
        .raise_for_status()
        .json()
    )
    assert result["provider"] == "local" and result["sources"]
    print(
        "Detector unavailable 503, unlocated intake, maintenance draft, local answer with sources OK"
    )
