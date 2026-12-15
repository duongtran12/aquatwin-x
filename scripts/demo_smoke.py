"""Read-only end-to-end checks. Never print the role file or response bodies."""
import json
import os
from pathlib import Path
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def check(tag, data, web=5191, api=8021):
    def read(port, path, key=None):
        req = Request(f"http://127.0.0.1:{port}{path}")
        if key:
            req.add_header("Authorization", f"Bearer {key}")
        with urlopen(req, timeout=12) as response:
            return response.read()

    def require(ok, name):
        if not ok:
            raise RuntimeError("Demo check failed: " + name)

    require(b'id="root"' in read(web, "/"), "web")
    require(read(web, "/revision.txt").decode().strip() == tag, "web revision")
    status = json.loads(read(api, "/api/health/runtime"))
    runtime = status["runtime"]
    require(status["build_commit"] == tag, "API revision")
    require(runtime["effective_mode"] == "real" and runtime["wntr_available"]
            and not runtime["synthetic_data"], "WNTR")
    try:
        read(api, "/api/session")
    except HTTPError as exc:
        require(exc.code == 401, "anonymous access")
    else:
        raise RuntimeError("Role authentication disabled")
    keys = json.loads((Path(data) / "ltown-keys.json").read_text(encoding="utf8"))
    require(len(set(keys.values())) == 4, "four distinct role keys")
    for role in ["engineer", "lead", "field", "viewer"]:
        require(json.loads(read(api, "/api/session", keys[role]))["role"] == role, role)
        require("items" in json.loads(read(api, "/api/work-items?limit=1", keys[role])), "queue")
    network = json.loads(read(api, "/api/networks/l-town-24h", keys["viewer"]))
    require(any(p["id"] == "p257" for p in network["elements"]["links"]), "L-Town")
    print("OK web, API, L-Town, WNTR, 4 roles and queues", tag)


if __name__ == "__main__":
    check(sys.argv[1], os.environ["LT_DATA"], int(os.getenv("LT_WEB", "5191")),
          int(os.getenv("LT_API_PORT", "8021")))
