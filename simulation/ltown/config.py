"""Pinned inputs. The 15 m pressure target is an exercise assumption."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parents[1] / "data"
OUTPUT = DATA / "processed" / "ltown"
NETWORK = "l-town-24h"
INP = DATA / "networks" / f"{NETWORK}.inp"
STEP = 300
REQUIRED_M = 15.0
RAW_SHA = "a7551b86745f4cc3433c78e60023077fa1386947d4d35372ffd3a0405622b436"
INP_SHA = "d70a7c75318fca3bd6b703331c188f3bdf59d87e9a5985f886e9bbd20e8ec5ca"
PRESSURE = "n1 n4 n31 n54 n105 n114 n163 n188 n215 n229 n288 n296 n332 n342 n410 n415 n429 n458 n469 n495 n506 n516 n519 n549 n613 n636 n644 n679 n722 n726 n740 n752 n769".split()
FLOW = ["p227", "p235", "PUMP_1"]
SENSORS = PRESSURE + FLOW


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(obj):
    return sha(json.dumps(obj, sort_keys=True, allow_nan=False).encode())


def read(path):
    return path.read_text(encoding="utf-8")


def load(path):
    return json.loads(read(path))


def write(path, value):
    from tempfile import NamedTemporaryFile
    path.parent.mkdir(parents=True, exist_ok=True)
    encoded = json.dumps(value, ensure_ascii=False, allow_nan=False, indent=2)
    with NamedTemporaryFile("w", dir=path.parent, delete=False, encoding="utf-8") as f:
        f.write(encoded + "\n")
    Path(f.name).replace(path)


LEAK = load(ROOT / "leak.json")
MAINTENANCE = load(ROOT / "maintenance.json")
CONFIG = dict(step_s=STEP, pressure_m=REQUIRED_M, demand_model="PDD", minimum_m=0,
              leak=LEAK, maintenance=MAINTENANCE)
VERSIONS = dict(network_id=NETWORK, inp_hash=INP_SHA, sensor_version=digest(SENSORS),
                simulation_config_hash=digest(CONFIG))


def versions(service):
    if sha(service._network_path(NETWORK).read_bytes()) != INP_SHA:
        raise ValueError("L-Town network version mismatch")
    return dict(VERSIONS, valve_version=digest(load(service._valve_path(NETWORK))))
