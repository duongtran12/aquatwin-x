"""One hydraulic input path for training, replay and valve impact calculations."""
from simulation.engine.scenario import LeakScenario
from simulation.engine.simulator import _add_pipe_leak, _load_wntr, _new_pdd_network, _run_wntr
from .config import FLOW, INP, INP_SHA, PRESSURE, REQUIRED_M, STEP, sha


def network(duration, multiplier=1., shift=0, surge=False):
    if sha(INP.read_bytes()) != INP_SHA:
        raise ValueError("Unexpected L-Town input")
    wntr = _load_wntr()
    net = _new_pdd_network(wntr, INP)
    net.options.hydraulic.minimum_pressure = 0
    net.options.hydraulic.required_pressure = REQUIRED_M
    net.options.hydraulic.demand_multiplier = multiplier
    net.options.time.duration = duration
    net.options.time.pattern_start = shift
    net.options.time.hydraulic_timestep = STEP
    net.options.time.report_timestep = STEP
    if surge:
        pattern = net.get_pattern("P-Residential")
        values = pattern.multipliers.copy()
        for t in range(3600, 5400, STEP):
            i = ((t + shift) // net.options.time.pattern_timestep) % len(values)
            values[i] *= 1.25
        pattern.multipliers = values
    return net


def add_leak(net, case):
    scenario = LeakScenario(
        pipe_id=case["pipe_id"], leak_area=case["area"], start_time=case["start_time"],
        end_time=case["planned_end"], split_position=case["position_percent"] / 100,
        duration_seconds=case["duration"], time_step_seconds=STEP,
        # This run represents an untreated leak. Valve controls are applied separately.
    )
    return _add_pipe_leak(net, _load_wntr(), scenario)


def solve(net):
    results = _run_wntr(net, _load_wntr(), "L-Town")
    if list(results.node["pressure"].index) != list(range(0, int(net.options.time.duration) + 1, STEP)):
        raise ValueError("Incomplete hydraulic timeline")
    return results


def readings(result):
    import numpy as np
    obs = np.column_stack((result.node["pressure"][PRESSURE], result.link["flowrate"][FLOW]))
    if not np.isfinite(obs).all():
        raise ValueError("Invalid sensor reading")
    return obs
