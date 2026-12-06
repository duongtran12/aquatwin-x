import json
from dataclasses import asdict, dataclass
from math import isclose, isfinite
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class LeakPoint:
    leak_id: str
    pipe_id: str
    position_percent: float
    area: float
    start_time: int
    repair_time: int

    def __post_init__(self) -> None:
        if not self.leak_id.strip() or not self.pipe_id.strip():
            raise ValueError("Mỗi điểm rò cần ID và ID ống")
        if not isfinite(self.position_percent) or not 0 <= self.position_percent <= 100:
            raise ValueError("Vị trí điểm rò phải từ 0 đến 100% chiều dài ống")
        if not isfinite(self.area) or self.area <= 0:
            raise ValueError("Diện tích điểm rò phải lớn hơn 0")
        if self.start_time < 0 or self.repair_time <= self.start_time:
            raise ValueError("Giờ sửa điểm rò phải sau giờ bắt đầu rò")

    def to_dict(self) -> dict[str, str | int | float]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "LeakPoint":
        return cls(
            leak_id=str(data["leak_id"]), pipe_id=str(data["pipe_id"]),
            position_percent=float(data["position_percent"]), area=float(data["area"]),
            start_time=int(data["start_time"]), repair_time=int(data["repair_time"]),
        )


@dataclass(frozen=True)
class LeakScenario:
    pipe_id: str
    leak_area: float
    start_time: int
    end_time: int
    split_position: float = 0.5
    discharge_coefficient: float = 0.75
    pressure_drop_threshold: float = 2.0
    duration_seconds: int | None = None
    time_step_seconds: int | None = None
    detection_time: int | None = None
    closure_time: int | None = None
    repair_time: int | None = None
    leaks: tuple[LeakPoint, ...] | None = None

    def __post_init__(self) -> None:
        if not self.pipe_id.strip():
            raise ValueError("pipe_id không được để trống")
        if self.leak_area <= 0:
            raise ValueError("leak_area phải lớn hơn 0")
        if self.start_time < 0:
            raise ValueError("start_time không được âm")
        if self.end_time <= self.start_time:
            raise ValueError("end_time phải lớn hơn start_time")
        if self.repair_time is not None and self.repair_time != self.end_time:
            raise ValueError("end_time và repair_time phải bằng nhau")
        if self.leaks is None and not 0.05 <= self.split_position <= 0.95:
            raise ValueError("split_position phải nằm trong đoạn 0.05 đến 0.95")
        if not 0 < self.discharge_coefficient <= 1:
            raise ValueError("discharge_coefficient phải thuộc đoạn (0, 1]")
        if self.pressure_drop_threshold < 0:
            raise ValueError("pressure_drop_threshold không được âm")
        repair = self.repair_time if self.repair_time is not None else self.end_time
        detection = self.detection_time if self.detection_time is not None else self.start_time
        closure = self.closure_time if self.closure_time is not None else detection
        duration = self.duration_seconds if self.duration_seconds is not None else max(86400, repair)
        step = self.time_step_seconds if self.time_step_seconds is not None else 3600
        if not (0 <= self.start_time <= detection <= closure < repair <= duration):
            raise ValueError("Thời điểm phải theo thứ tự: rò ≤ phát hiện ≤ đóng van < sửa xong ≤ tổng thời lượng")
        if step <= 0 or duration % step or duration // step > 288:
            raise ValueError("Bước thời gian phải chia hết tổng thời lượng và tạo tối đa 288 khoảng")
        if any(value % step for value in (self.start_time, detection, closure, repair)):
            raise ValueError("Các thời điểm sự cố phải trùng với bước thời gian")
        leaks = self.leaks
        if leaks is None:
            leaks = (LeakPoint("L1", self.pipe_id, self.split_position * 100, self.leak_area, self.start_time, repair),)
            object.__setattr__(self, "leaks", leaks)
        if not 1 <= len(leaks) <= 5:
            raise ValueError("Kịch bản cần từ 1 đến 5 điểm rò")
        if len({leak.leak_id for leak in leaks}) != len(leaks):
            raise ValueError("ID điểm rò không được trùng")
        if len({(leak.pipe_id, leak.position_percent) for leak in leaks}) != len(leaks):
            raise ValueError("Hai điểm rò không được cùng vị trí trên một ống")
        first = leaks[0]
        if self.pipe_id != first.pipe_id or not isclose(self.leak_area, first.area) or not isclose(self.split_position * 100, first.position_percent):
            raise ValueError("Thông tin một điểm rò cũ không khớp điểm đầu trong danh sách leaks")
        if any(leak.repair_time > duration or leak.start_time % step or leak.repair_time % step for leak in leaks):
            raise ValueError("Thời gian từng điểm rò phải nằm trong tổng thời lượng và trùng bước thời gian")
        if self.start_time != min(leak.start_time for leak in leaks) or repair != max(leak.repair_time for leak in leaks):
            raise ValueError("Mốc bắt đầu và sửa xong chung phải bao trùm mọi điểm rò")

    @property
    def duration(self) -> int:
        return self.duration_seconds if self.duration_seconds is not None else max(86400, self.repair)

    @property
    def step(self) -> int:
        return self.time_step_seconds if self.time_step_seconds is not None else 3600

    @property
    def detection(self) -> int:
        return self.detection_time if self.detection_time is not None else self.start_time

    @property
    def closure(self) -> int:
        return self.closure_time if self.closure_time is not None else self.detection

    @property
    def repair(self) -> int:
        return self.repair_time if self.repair_time is not None else self.end_time

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def require_single_leak_simulation(self) -> None:
        if len(self.leaks) != 1:
            raise ValueError("Hàm mô phỏng một điểm rò chỉ nhận một điểm rò")
        if not 5 <= self.leaks[0].position_percent <= 95:
            raise ValueError("Hàm mô phỏng một điểm rò chỉ nhận vị trí từ 5% đến 95%")

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "LeakScenario":
        leaks = tuple(LeakPoint.from_dict(item) for item in data["leaks"]) if data.get("leaks") is not None else None
        first = leaks[0] if leaks else None
        return cls(
            pipe_id=str(data.get("pipe_id", first.pipe_id if first else "")),
            leak_area=float(data.get("leak_area", first.area if first else 0)),
            start_time=int(data.get("start_time", min(leak.start_time for leak in leaks) if leaks else 0)),
            end_time=int(data.get("end_time", max(leak.repair_time for leak in leaks) if leaks else 0)),
            split_position=float(data.get("split_position", first.position_percent / 100 if first else 0.5)),
            discharge_coefficient=float(data.get("discharge_coefficient", 0.75)),
            pressure_drop_threshold=float(data.get("pressure_drop_threshold", 2.0)),
            duration_seconds=int(data["duration_seconds"]) if data.get("duration_seconds") is not None else None,
            time_step_seconds=int(data["time_step_seconds"]) if data.get("time_step_seconds") is not None else None,
            detection_time=int(data["detection_time"]) if data.get("detection_time") is not None else None,
            closure_time=int(data["closure_time"]) if data.get("closure_time") is not None else None,
            repair_time=int(data["repair_time"]) if data.get("repair_time") is not None else None,
            leaks=leaks,
        )


def load_leak_scenario(scenario_path: str | Path) -> LeakScenario:
    path = Path(scenario_path).resolve()
    if not path.is_file():
        raise FileNotFoundError(f"Không tìm thấy file kịch bản: {path}")

    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError("Nội dung kịch bản phải là một JSON object")
    return LeakScenario.from_dict(data)

