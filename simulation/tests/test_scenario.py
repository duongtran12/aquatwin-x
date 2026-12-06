import json
import tempfile
import unittest
from pathlib import Path

from simulation.engine.scenario import LeakPoint, LeakScenario, load_leak_scenario


class LeakScenarioTests(unittest.TestCase):
    def test_loads_valid_scenario(self) -> None:
        scenario = LeakScenario(
            pipe_id="P3",
            leak_area=0.0005,
            start_time=7200,
            end_time=43200,
        )

        self.assertEqual(scenario.pipe_id, "P3")
        self.assertEqual(scenario.split_position, 0.5)
        self.assertEqual(scenario.discharge_coefficient, 0.75)

    def test_rejects_invalid_time_range(self) -> None:
        with self.assertRaises(ValueError):
            LeakScenario(
                pipe_id="P3",
                leak_area=0.0005,
                start_time=7200,
                end_time=3600,
            )

    def test_reads_json_file(self) -> None:
        payload = {
            "pipe_id": "P2",
            "leak_area": 0.0003,
            "start_time": 3600,
            "end_time": 10800,
        }
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as directory:
            path = Path(directory) / "scenario.json"
            path.write_text(json.dumps(payload), encoding="utf-8")

            scenario = load_leak_scenario(path)

        self.assertEqual(scenario.pipe_id, "P2")
        self.assertEqual(scenario.end_time, 10800)
        self.assertEqual(len(scenario.leaks), 1)
        self.assertEqual(scenario.leaks[0].position_percent, 50)

    def test_accepts_two_points_on_one_pipe_and_round_trips(self) -> None:
        data = {
            "leaks": [
                {"leak_id": "L1", "pipe_id": "P3", "position_percent": 25, "area": 0.0002, "start_time": 3600, "repair_time": 10800},
                {"leak_id": "L2", "pipe_id": "P3", "position_percent": 75, "area": 0.0003, "start_time": 7200, "repair_time": 14400},
            ],
            "duration_seconds": 21600, "time_step_seconds": 3600,
            "detection_time": 7200, "closure_time": 10800,
        }

        scenario = LeakScenario.from_dict(data)

        self.assertEqual(scenario.start_time, 3600)
        self.assertEqual(scenario.repair, 14400)
        self.assertEqual(LeakScenario.from_dict(scenario.to_dict()).leaks, scenario.leaks)
        with self.assertRaisesRegex(ValueError, "chỉ nhận một điểm rò"):
            scenario.require_single_leak_simulation()

    def test_rejects_duplicate_location_and_six_points(self) -> None:
        point = LeakPoint("L1", "P3", 50, 0.0002, 3600, 10800)
        with self.assertRaisesRegex(ValueError, "cùng vị trí"):
            LeakScenario("P3", 0.0002, 3600, 10800, leaks=(point, LeakPoint("L2", "P3", 50, 0.0002, 3600, 10800)))
        with self.assertRaisesRegex(ValueError, "1 đến 5"):
            LeakScenario("P3", 0.0002, 3600, 10800, leaks=tuple(LeakPoint(f"L{i}", "P3", i * 10, 0.0002, 3600, 10800) for i in range(1, 7)))


if __name__ == "__main__":
    unittest.main()
