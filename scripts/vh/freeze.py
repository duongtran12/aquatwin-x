"""Create the migration baseline after VH01 probes in the QA directory."""

import json
import sqlite3
from hashlib import sha256
from pathlib import Path

from cases import ht, other, tc

root = Path("web")
result = {}
for name in ("ready", "assign"):
    key = json.loads(Path(name + ".json").read_text())["id"]
    case = tc.get("cases/" + key).raise_for_status().json()
    if name == "ready":
        assert case["state"] == "closed"
        assert any(e.get("pressure_m") == 170 for e in case["field"])
    else:
        assert case["handoff"]["recipient"] == "to-03"
    for doc in tc.get(f"cases/{key}/documents").raise_for_status().json():
        if doc["kind"] != "CV":
            continue
        path = "documents/" + doc["id"]
        data = tc.get(path).raise_for_status().content
        assert data.startswith(b"%PDF") and tc.get(path).content == data
        result[name] = {"document": doc["id"], "sha256": sha256(data).hexdigest()}
        break
    assert name in result

for user in (ht, other):
    assert "zz-no-such-person" in user.get("work-items?bucket=done").text
for path, tables in [
    (
        "data/aquatwin_history.db",
        (
            "operation_cases",
            "operation_urgent",
            "operation_replays",
            "operation_events",
            "documents",
            "field_images",
        ),
    ),
    ("test-users/members.db", ("members", "teams")),
]:
    with sqlite3.connect(root / path) as db:
        assert db.execute("pragma integrity_check").fetchone()[0] == "ok"
        result.update(
            {t: db.execute(f"select count(*) from {t}").fetchone()[0] for t in tables}
        )
        with sqlite3.connect("before-" + Path(path).name) as snapshot:
            db.backup(snapshot)
assert result["members"] == 6
Path("baseline.json").write_text(json.dumps(result, indent=2))
print(result)
