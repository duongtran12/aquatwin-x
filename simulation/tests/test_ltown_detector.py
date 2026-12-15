import numpy as np

from simulation.ltown.detector import alert_starts, features


def test_incomplete_readings_cannot_trigger():
    assert features(np.zeros((6, 36))) is None
    data = np.ones((7, 36))
    assert np.allclose(features(data), 0)
    data[-1, 0] = np.nan
    assert features(data) is None
    assert list(alert_starts([.99, None, .99, .95, .99, .3, .92, .93], .9, 2)) == [3, 7]
