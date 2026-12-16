"""Use pre-upgrade source and both snapshots in a separate directory. No live DB access."""

import json
import shutil
import sqlite3
import sys
from contextlib import closing
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

here = Path.cwd()
assert here.name == "VH02" and here.parent.name == "van-hanh"
old = here.parent / "VH01"
sys.path.insert(0, str(old / "web"))
from backend.app.services.history import RunHistoryStore
from backend.app.services.operations import Operations

baseline = json.loads((old / "baseline.json").read_text())
with TemporaryDirectory(dir=here) as folder:
    for file in ("members.db", "aquatwin_history.db"):
        restored = Path(folder) / file
        shutil.copyfile(old / ("before-" + file), restored)
        with closing(sqlite3.connect(restored)) as db:
            assert db.execute("pragma integrity_check").fetchone()[0] == "ok"
            if file == "members.db":
                assert (
                    db.execute("select count(*) from members where enabled").fetchone()[
                        0
                    ]
                    == 6
                )
                continue
            assert not db.execute(
                "select 1 from sqlite_master where name='work_review'"
            ).fetchone()
            for kind in ("ready", "assign"):
                doc = baseline[kind]
                data = db.execute(
                    "select pdf from documents where id=?", (doc["document"],)
                ).fetchone()[0]
                assert sha256(data).hexdigest() == doc["sha256"]
        store = Operations(RunHistoryStore(restored), None)
        with store.transaction() as db:
            keys = db.execute("SELECT id FROM operation_cases").fetchall()
            assert len(keys) == baseline["operation_cases"]
            for (key,) in keys:
                assert store.get(db, key)["id"] == key
print("Previous source reads both restored snapshots: 6 accounts, 6 cases, 2 hashes OK")
