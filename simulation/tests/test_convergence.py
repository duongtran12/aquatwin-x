from types import SimpleNamespace

import pytest

from backend.app.services.aquatwin_service import AquaTwinService
from simulation.engine.simulator import HydraulicConvergenceError, _run_wntr


def _fake_wntr(result=None, error=None):
    class FakeSimulator:
        def __init__(self, network):
            pass

        def run_sim(self):
            if error:
                raise error
            return result

    return SimpleNamespace(sim=SimpleNamespace(WNTRSimulator=FakeSimulator))


def _network():
    return SimpleNamespace(options=SimpleNamespace(time=SimpleNamespace(duration=7200)))


def test_wntr_error_code_rejects_partial_results() -> None:
    result = SimpleNamespace(error_code=2, node={"pressure": SimpleNamespace(index=[0, 3600])})
    with pytest.raises(HydraulicConvergenceError, match="mạng sự cố"):
        _run_wntr(_network(), _fake_wntr(result=result), "mạng sự cố")


def test_wntr_missing_final_step_rejects_partial_results() -> None:
    result = SimpleNamespace(error_code=None, node={"pressure": SimpleNamespace(index=[0, 3600])})
    with pytest.raises(HydraulicConvergenceError, match="thiếu kết quả"):
        _run_wntr(_network(), _fake_wntr(result=result), "phục hồi")


def test_wntr_convergence_exception_has_phase() -> None:
    with pytest.raises(HydraulicConvergenceError, match="phục hồi"):
        _run_wntr(_network(), _fake_wntr(error=RuntimeError("Simulation did not converge at time 1:00")), "phục hồi")


def test_other_wntr_runtime_error_is_not_mislabeled() -> None:
    with pytest.raises(RuntimeError, match="unrelated"):
        _run_wntr(_network(), _fake_wntr(error=RuntimeError("unrelated")), "phục hồi")


def test_auto_mode_does_not_replace_nonconvergence_with_demo_data() -> None:
    def failed_real():
        raise HydraulicConvergenceError("WNTR không hội tụ")

    with pytest.raises(HydraulicConvergenceError, match="WNTR không hội tụ"):
        AquaTwinService("auto")._execute(failed_real, lambda: {"synthetic": True})
