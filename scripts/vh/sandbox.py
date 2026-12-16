"""Build and serve a disposable, loopback-only pilot from checkout sources."""

import argparse
import os
import shutil
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PORT = 8137
URL = f"http://127.0.0.1:{PORT}"
USERS = (
    "ky-su=engineer",
    "ky-su-2=engineer",
    "truong-ca=lead",
    "to-02=field",
    "to-03=field",
    "xem=viewer",
)


def copy_code(work):
    for name in ("backend", "simulation", "optimization", "experiments"):
        shutil.copytree(
            ROOT / name,
            work / name,
            dirs_exist_ok=True,
            ignore=shutil.ignore_patterns(
                "__pycache__", "outputs", "*.db", ".env", ".venv"
            ),
        )
    shutil.copyfile(ROOT / "deploy/pilot/pilot.py", work / "pilot.py")


def prepare(work):
    work.mkdir(parents=True, exist_ok=False)
    source = ROOT / "data"
    for name in (
        "networks/l-town-24h.inp",
        "valves/l-town-24h_valves.json",
        "processed/ltown/detector.json",
        "processed/ltown/evaluation.json",
        "processed/ltown/validation.json",
    ):
        dest = work / "data" / name
        dest.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(source / name, dest)
    shutil.copytree(
        source / "processed/ltown/dataset", work / "data/processed/ltown/dataset"
    )
    expiry = datetime.now(UTC) + timedelta(days=1)
    subprocess.run(
        [
            sys.executable,
            str(ROOT / "deploy/pilot/members.py"),
            str(work / "test-users"),
            "--expires",
            expiry.isoformat(),
            "--members",
            *USERS,
        ],
        check=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("run", help="unique child folder of output/van-hanh")
    parser.add_argument("--upgrade", action="store_true")
    parser.add_argument("--blind", action="store_true")
    args = parser.parse_args()
    base = (ROOT / "output/van-hanh").resolve()
    work = (base / args.run / "web").resolve()
    if not work.is_relative_to(base) or work.parent == base:
        parser.error("invalid sandbox path")
    if args.upgrade:
        if not (work / "test-users/private.json").is_file():
            parser.error("missing QA users")
    else:
        prepare(work)
    copy_code(work)
    os.chdir(work)
    sys.path.insert(0, str(work))
    for key in list(os.environ):
        if key.startswith(("AQUATWIN_", "GEMINI_", "AWS_", "LTOWN_")):
            del os.environ[key]
    os.environ.update(
        AQUATWIN_RUNTIME_MODE="real",
        AQUATWIN_MEMBERS=str(work / "test-users/members.db"),
        AQUATWIN_ORIGIN=URL,
        AWS_EC2_METADATA_DISABLED="true",
    )
    if args.blind:
        os.environ["AQUATWIN_BLIND"] = "1"
    import uvicorn
    from pilot import app
    from starlette.staticfiles import StaticFiles

    site = StaticFiles(directory=work.parent / "site", html=True)

    async def main(scope, receive, send):
        target = (
            app
            if scope["type"] != "http" or scope["path"].startswith("/api/")
            else site
        )
        await target(scope, receive, send)

    uvicorn.run(main, host="127.0.0.1", port=PORT, access_log=False)
