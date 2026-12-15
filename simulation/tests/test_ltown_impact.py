import pytest

from simulation.ltown.impact import classify, intervals


@pytest.mark.parametrize("values,label", [
    ((0, 0, 15, True), "monitor"), ((.001, 0, 0, False), "out"),
    ((.001, .0005, 9, True), "weak"), ((.001, .0005, 16, True), "short"),
    ((.001, .001, 15, True), "ok"), ((.001, .001, 20, False), "unknown"),
    ((.001, None, 20, True), "unknown"),
])
def test_classification(values, label):
    assert classify(*values) == label


def test_half_open_intervals():
    def frames(states):
        return [dict(time_seconds=i*300, nodes={"n": {"status": state}}) for i,state in enumerate(states)]
    normal = frames(["ok", "ok", "weak", "ok"])
    actual = frames(["out", "out", "out", "weak"])
    assert intervals(actual, normal) == {"n": [
        dict(start=0, end=600, status="out", baseline="ok"),
        dict(start=600, end=900, status="out", baseline="weak")]}
