"""Use only the stopped, disposable VH20 run. Never keep a backup password."""

import sqlite3
import subprocess
import sys
from pathlib import Path
from secrets import token_urlsafe
from time import perf_counter

from cryptography.exceptions import InvalidTag

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from simulation.ltown.recovery import inventory, restore, snapshot

here = Path.cwd()
assert here.parent == ROOT / "output/van-hanh" and here.name.startswith("VH21")
src = here.parent / "VH20web/web"
commit = subprocess.check_output(
    ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True
).strip()
secret = token_urlsafe(40)
t0 = perf_counter()
file = here / "bundle.atx"
counts = snapshot(src / "data", src / "test-users/members.db", commit, file, secret)
print(
    "backup seconds",
    round(perf_counter() - t0, 2),
    "bytes",
    file.stat().st_size,
    counts,
)
for name, bad in (
    ("truncated", file.read_bytes()[:-80]),
    ("tampered", file.read_bytes() + b"x"),
):
    sample = here / name
    sample.write_bytes(bad)
    try:
        restore(sample, here / "bad", secret)
    except InvalidTag:
        assert not (here / "bad").exists()
        print(name, "refused")
    else:
        raise AssertionError("Invalid bundle accepted")
try:
    snapshot(src / "data", here / "absent.db", commit, here / "missing.atx", secret)
except sqlite3.OperationalError as error:
    assert not (here / "missing.atx").exists()
    print("missing database refused", type(error).__name__)
else:
    raise AssertionError("Missing members accepted")
target = here / "web/data"
target.parent.mkdir()
t0 = perf_counter()
assert restore(file, target, secret) == counts
after = inventory(target)
for name, value in counts.items():
    assert after[name] == (0 if name in ("sessions", "devices") else value)
print("restore seconds", round(perf_counter() - t0, 2), "sessions and devices zero")
try:
    restore(file, target, secret)
except FileExistsError:
    print("overwrite refused")
else:
    raise AssertionError("Overwrote target")
