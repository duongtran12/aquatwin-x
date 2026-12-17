from datetime import UTC, datetime, timedelta
from typing import Literal
from pydantic import AwareDatetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from simulation.ltown.config import NETWORK, STEP


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class LeakProof(Payload):
    kind: Literal["survey", "receipt"]
    reference: str = Field(min_length=3, max_length=100)
    reporter: str = Field(min_length=2, max_length=100)
    observed_at: str = Field(max_length=40)
    endpoints: tuple[str, str]
    reviewed: Literal[True]
    parameters: Literal["exercise", "engineer"] = "exercise"

    @model_validator(mode="after")
    def check(self):
        stamp = datetime.fromisoformat(self.observed_at)
        if stamp.utcoffset() is None or stamp > datetime.now(tz=UTC):
            raise ValueError("Kiểm tra thời điểm xác minh và múi giờ")
        if not all(any(c.isalnum() for c in s) for s in (self.reference,self.reporter)):
            raise ValueError("Cần người cung cấp và mã đối chiếu")
        return self


class CaseInput(Payload):
    proof: LeakProof | None = None
    network_id: Literal["l-town-24h"] = NETWORK
    request_id: str = Field(min_length=1, max_length=128)
    type: Literal["maintenance", "leak"]
    pipe_id: str = Field(min_length=1, max_length=64)
    origin: str | None = None
    planned_start: int = 7200
    planned_end: int = 14400
    duration: int = 21600
    leaks: list = Field(default_factory=list, max_length=0)
    start_time: int | None = None
    area: float | None = Field(default=None, gt=0)
    position_percent: float | None = Field(default=None, ge=5, le=95)
    verified_by: str = Field(default="", max_length=100)
    notes: str = Field(default="", max_length=500)
    unavailable: list[str] = Field(default_factory=list, max_length=64)
    standby: list[str] = Field(default_factory=list, max_length=6)
    priority: list[str] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def check_schedule(self):
        if self.origin:
            origin = datetime.fromisoformat(self.origin)
            if (origin.utcoffset() != timedelta(hours=7) or origin.minute % 5
                    or origin.second or origin.microsecond or origin.year < 2000 or origin.year > 2100):
                raise ValueError("Mốc bắt đầu cần đúng múi giờ +07:00 và bước 5 phút")
        times = [self.planned_start, self.planned_end, self.duration]
        if not 0 < self.planned_start < self.planned_end < self.duration <= 86400:
            raise ValueError("Cần có mốc trước khi đóng và sau khi mở lại van")
        if self.type == "leak":
            if self.standby:
                raise ValueError("Chỉ đặt liên thông dự phòng khi bảo trì")
            if not self.verified_by or not self.notes:
                raise ValueError("Thiếu xác nhận của kỹ sư")
            if self.area is None or self.position_percent is None or self.start_time is None:
                raise ValueError("Thiếu thông số rò giả định")
            if not 0 <= self.start_time <= self.planned_start:
                raise ValueError("Giờ rò phải trước hoặc bằng giờ cô lập")
            times.append(self.start_time)
        elif any(v is not None for v in (self.area, self.position_percent, self.start_time)):
            raise ValueError("Bảo trì chỉ cần đoạn ống và lịch dừng")
        if any(t % STEP for t in times):
            raise ValueError("Thời gian phải khớp bước 5 phút")
        return self


class Confirmation(CaseInput):
    request_id: str = Field(min_length=1,max_length=100)
    investigation_revision: int = Field(ge=1)


class CaseEdit(CaseInput):
    correction_reason: str = Field("",max_length=500)
    revision: int = Field(ge=1)


class Revision(Payload):
    revision: int = Field(ge=1)


class Compare(Revision):
    alternate_start: int | None = None
    manual: list[str] | None = Field(default=None, max_length=12)
    opened: list[str] = Field(default_factory=list, max_length=6)


class Choice(Revision):
    plan_id: str


class LeakExercise(Payload):
    name: str = Field(min_length=1, max_length=72, pattern=r"^[^\x00-\x1f]+$")
    pipe_id: str = Field(min_length=1, max_length=64)
    start_time: int = Field(ge=1800, le=6300, multiple_of=STEP)
    position_percent: int = Field(ge=5, le=95)
    area_mm2: int = Field(ge=1, le=1000)


class ReplayInput(Payload):
    mode: Literal["exercise", "normal", "surge"]
    scenario_id: str | None = Field(default=None, pattern=r"^[a-f0-9]{32}$")

    @model_validator(mode="after")
    def check_scenario(self):
        if self.scenario_id and self.mode != "exercise":
            raise ValueError("Chỉ ca diễn tập mới dùng kịch bản rò")
        return self


class Tick(Payload):
    index: int = Field(ge=0)


class Verification(Payload):
    proof: LeakProof | None = None
    due: AwareDatetime | None = None
    decision: Literal["confirmed", "monitoring", "false_alarm"]
    operator: str = Field(min_length=1, max_length=100)
    note: str = Field(min_length=1, max_length=500)
    pipe_id: str | None = None
