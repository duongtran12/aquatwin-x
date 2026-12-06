from typing import Literal

from pydantic import BaseModel, Field, model_validator

from optimization.genetic import GeneticConfig
from simulation.engine import LeakScenario, RecoveryAction


class LeakPointPayload(BaseModel):
    leak_id: str = Field(min_length=1)
    pipe_id: str = Field(min_length=1)
    position_percent: float = Field(ge=0, le=100)
    area: float = Field(gt=0)
    start_time: int = Field(ge=0)
    repair_time: int = Field(gt=0)


class LeakScenarioPayload(BaseModel):
    pipe_id: str | None = Field(default=None, min_length=1)
    leak_area: float | None = Field(default=None, gt=0)
    start_time: int | None = Field(default=None, ge=0)
    end_time: int | None = Field(default=None, gt=0)
    split_position: float = Field(default=0.5, ge=0.05, le=0.95)
    discharge_coefficient: float = Field(default=0.75, gt=0, le=1)
    pressure_drop_threshold: float = Field(default=2.0, ge=0)
    duration_seconds: int | None = Field(default=None, gt=0, le=604800)
    time_step_seconds: int | None = Field(default=None, gt=0, le=86400)
    detection_time: int | None = Field(default=None, ge=0)
    closure_time: int | None = Field(default=None, ge=0)
    repair_time: int | None = Field(default=None, gt=0)
    leaks: list[LeakPointPayload] | None = Field(default=None, min_length=1, max_length=5)

    @model_validator(mode="after")
    def validate_time_range(self) -> "LeakScenarioPayload":
        if self.leaks is not None:
            first = self.leaks[0]
            self.pipe_id = first.pipe_id
            self.leak_area = first.area
            self.start_time = min(leak.start_time for leak in self.leaks)
            self.end_time = max(leak.repair_time for leak in self.leaks)
            self.repair_time = self.end_time
            self.split_position = first.position_percent / 100
        elif self.pipe_id is None or self.leak_area is None or self.start_time is None:
            raise ValueError("Cần khai báo danh sách leaks hoặc pipe_id, leak_area và start_time")
        if self.end_time is None:
            self.end_time = self.repair_time
        if self.end_time is None:
            raise ValueError("Cần khai báo end_time hoặc repair_time")
        if self.repair_time is not None and self.repair_time != self.end_time:
            raise ValueError("end_time và repair_time phải bằng nhau khi cùng được khai báo")
        if self.end_time <= self.start_time:
            raise ValueError("end_time phải lớn hơn start_time")
        LeakScenario.from_dict(self.model_dump())
        return self

    def to_domain(self) -> LeakScenario:
        return LeakScenario.from_dict(self.model_dump())


class RecoveryActionPayload(BaseModel):
    valve_id: str = Field(min_length=1)
    status: Literal["OPEN", "CLOSED"]

    def to_domain(self) -> RecoveryAction:
        return RecoveryAction(self.valve_id, self.status)


class BaselineSimulationRequest(BaseModel):
    network_id: str = "aquatwin_demo"


class FailureSimulationRequest(BaseModel):
    network_id: str = "aquatwin_demo"
    scenario: LeakScenarioPayload


class ManualRecoveryRequest(FailureSimulationRequest):
    actions: list[RecoveryActionPayload] = Field(min_length=1)


class OptimizationRequest(FailureSimulationRequest):
    algorithm: Literal["exhaustive", "ga"] = "ga"
    max_actions: int = Field(default=2, ge=0, le=5)
    top_k: int = Field(default=5, ge=1, le=50)
    population_size: int = Field(default=20, ge=2, le=100)
    generations: int = Field(default=20, ge=1, le=200)
    crossover_rate: float = Field(default=0.8, ge=0, le=1)
    mutation_rate: float = Field(default=0.1, ge=0, le=1)
    tournament_size: int = Field(default=3, ge=2)
    elite_count: int = Field(default=2, ge=1)
    seed: int = 42

    @model_validator(mode="after")
    def validate_genetic_parameters(self) -> "OptimizationRequest":
        if self.tournament_size > self.population_size:
            raise ValueError("tournament_size không được vượt population_size")
        if self.elite_count >= self.population_size:
            raise ValueError("elite_count phải nhỏ hơn population_size")
        return self

    def to_genetic_config(self) -> GeneticConfig:
        return GeneticConfig(
            population_size=self.population_size,
            generations=self.generations,
            crossover_rate=self.crossover_rate,
            mutation_rate=self.mutation_rate,
            tournament_size=self.tournament_size,
            elite_count=self.elite_count,
            max_actions=self.max_actions,
            seed=self.seed,
        )


class BatchExperimentRequest(BaseModel):
    network_id: str = "aquatwin_demo"
    pipe_ids: list[str] = Field(min_length=1, max_length=12)
    leak_areas: list[float] = Field(min_length=1, max_length=5)
    seeds: list[int] = Field(default=[7, 42, 101], min_length=1, max_length=10)
    start_time: int = Field(default=7200, ge=0)
    end_time: int = Field(default=43200, gt=0)
    population_size: int = Field(default=20, ge=2, le=100)
    generations: int = Field(default=20, ge=1, le=200)
    max_actions: int = Field(default=2, ge=0, le=5)
    top_k: int = Field(default=5, ge=1, le=50)

    @model_validator(mode="after")
    def validate_batch(self) -> "BatchExperimentRequest":
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be later than start_time")
        if len(set(self.pipe_ids)) != len(self.pipe_ids):
            raise ValueError("pipe_ids must not contain duplicates")
        if len(set(self.seeds)) != len(self.seeds):
            raise ValueError("seeds must not contain duplicates")
        if any(area <= 0 for area in self.leak_areas):
            raise ValueError("leak_areas must be greater than zero")
        return self

