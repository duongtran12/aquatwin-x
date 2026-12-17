import json
from pathlib import Path

from simulation.ltown.config import FLOW, PRESSURE


def test_map_matches_ltown_channels():
    project = Path(__file__).resolve().parents[2]
    path = project / "frontend/src/operations/sensors.json"
    assert json.loads(path.read_text(encoding="utf8")) == {
        "pressure": PRESSURE,
        "flow": FLOW,
    }
