from copy import deepcopy

import pytest
from fastapi import HTTPException

from backend.app.services.offline import Pending, allowed


def test_handoff_after_first_upload():
    c = {
        "work": {"checksum": "a", "points": ["n350"]},
        "dispatch": {"assignee_id": "u", "accepted": True},
        "coordination": [{"action": "accept", "event_id": "first"}],
        "state": "active",
        "progress": {"repaired": True, "restore": []},
    }
    b = Pending(
        revision=4,
        checksum="a",
        event_id="e",
        grant="first",
        basis=None,
        asset="n350",
        minute=242,
        pressure_m=17,
        device="m",
        supplied=True,
    )
    allowed(c, "u", b)
    for update, status in [
        ({"hold": True}, 409),
        ({"handoff": True}, 409),
        ({"work": {"checksum": "b"}}, 409),
        ({"state": "cancelled"}, 409),
        ({"dispatch": {"assignee_id": "other", "accepted": True}}, 403),
        ({"coordination": [{"action": "receive", "event_id": "second"}]}, 403),
    ]:
        with pytest.raises(HTTPException) as err:
            allowed({**deepcopy(c), **update}, "u", b)
        assert err.value.status_code == status
