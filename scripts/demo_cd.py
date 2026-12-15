"""Windows loopback demo updater. Run the installed copy, never a PR checkout on a runner."""
import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from demo_smoke import check

HOME = Path(__file__).resolve().parent
REPO = "duongtran12/aquatwin-x"
PROJECT = "aquatwin-ct"
STATE = HOME / "state.json"


def run(*command, capture=False, timeout=None):
    background = Path(sys.executable).name.lower() == "pythonw.exe"
    result = subprocess.run(command, cwd=HOME, check=True,
                            timeout=timeout,
                            creationflags=subprocess.CREATE_NO_WINDOW if background else 0,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode("utf-8")


def demo_ready():
    # A deployment needs the running API to back up the existing database.
    try:
        status = run("docker", "inspect", "--type", "container", "--format",
                     "{{.State.Status}}", f"{PROJECT}-api-1", capture=True, timeout=10)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, FileNotFoundError):
        print("Skipping update: Docker or the local demo is unavailable.")
        return False
    if status.strip() != "running":
        print("Skipping update: the local demo API is stopped.")
        return False
    return True


def api(route):
    return json.loads(run("gh", "api", f"repos/{REPO}/{route}", capture=True))


def latest():
    sha = api("commits/main")["sha"]
    if not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("Invalid SHA")
    runs = api(f"actions/workflows/ci.yml/runs?branch=main&event=push&head_sha={sha}")["workflow_runs"]
    if not runs:
        return None
    ci = runs[0]
    if (ci["head_sha"] != sha or ci["head_branch"] != "main" or ci["event"] != "push"
            or ci["head_repository"]["full_name"].lower() != REPO
            or ci["status"] != "completed" or ci["conclusion"] != "success"):
        return None
    artifacts = api(f"actions/runs/{ci['id']}/artifacts")["artifacts"]
    if any(a["name"] == "demo-" + sha and not a["expired"] for a in artifacts):
        return sha, ci["id"]
    return None


def download(tag, run_id):
    with tempfile.TemporaryDirectory(dir=HOME) as tmp:
        run("gh", "run", "download", str(run_id), "--repo", REPO, "--name", "demo-" + tag,
            "--dir", tmp)
        image = Path(tmp) / "images.tar.gz"
        with image.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != (Path(tmp) / "images.sha256").read_text().split()[0]:
            raise ValueError("Image checksum mismatch")
        run("docker", "load", "--input", str(image))


def compose(tag, *args):
    os.environ["LT_TAG"] = tag
    run("docker", "compose", "-p", PROJECT, "-f", "compose.ltown.yml", *args)


def start(tag):
    compose(tag, "up", "-d", "--no-deps", "--no-build", "--pull", "never",
            "--wait", "--wait-timeout", "120", "api", "web")
    if tag != "shift":  # Original local release predates revision.txt
        check(tag, os.environ["LT_DATA"])


def save(state):
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=2))
    tmp.replace(STATE)


def deploy(state, tag):
    old = state["active"]
    if old == tag:
        return start(tag)
    # Verify both tags and validate the existing L-Town model before switching.
    for service in ("web", "runtime"):
        for revision in (tag, old):
            run("docker", "image", "inspect", f"aquatwin-ltown-{service}:{revision}", capture=True)
    data = Path(os.environ["LT_DATA"])
    for file in ("aquatwin_history.db", "ltown-keys.json", "processed/ltown/detector.json"):
        if not (data / file).is_file():
            raise RuntimeError("Existing demo data required: " + file)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    compose(old, "exec", "-T", "api", "python", "-m", "simulation.ltown.admin", "backup",
            f"/app/data/processed/cd-backups/{stamp}")
    compose(tag, "run", "--no-deps", "--rm", "--pull", "never", "setup")
    try:
        start(tag)
        save(dict(active=tag, previous=old, backup=stamp))
    except Exception:
        print("Health check failed. Restoring previous images.", flush=True)
        start(old)
        raise


def main():
    import msvcrt
    cli = argparse.ArgumentParser()
    cli.add_argument("action", choices=["poll", "local", "rollback", "resume", "check"])
    args = cli.parse_args()
    if not (HOME / "data-path.txt").exists():
        cli.error("Install with install-demo.ps1 first")
    os.environ.update(LT_DATA=(HOME / "data-path.txt").read_text(encoding="utf-8-sig").strip(),
                      LT_API_PORT="8021", LT_WEB="5191", GH_PROMPT_DISABLED="1")
    with (HOME / "update.lock").open("a+b") as lock:
        msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        state = json.loads(STATE.read_text()) if STATE.exists() else {"active": "shift"}
        pause = HOME / "paused"
        if args.action == "check":
            return check(state["active"], os.environ["LT_DATA"])
        if args.action == "local":
            root = Path((HOME / "source-path.txt").read_text(encoding="utf-8-sig").strip())
            sha = run("git", "-C", str(root), "rev-parse", "HEAD", capture=True).strip()
            # Only tracked files. The data volume and local secrets stay out of the build.
            with tempfile.TemporaryDirectory(dir=HOME) as tmp:
                archive = Path(tmp) / "source.tar"
                run("git", "-C", str(root), "archive", "-o", str(archive), sha)
                import tarfile
                with tarfile.open(archive) as files:
                    files.extractall(tmp, filter="data")
                os.environ["LT_TAG"] = sha
                run("docker", "compose", "-p", PROJECT, "-f", str(Path(tmp) / "compose.ltown.yml"),
                    "build", "setup", "web")
            return deploy(state, sha)
        if args.action == "rollback":
            pause.touch()
            return deploy(state, state["previous"])
        if args.action == "resume":
            pause.unlink(missing_ok=True)
        if pause.exists() or not demo_ready():
            return
        candidate = latest()
        if not candidate or candidate[0] == state["active"]:
            print("No new successful main release.")
            return
        download(*candidate)
        if latest() == candidate:
            deploy(state, candidate[0])


if __name__ == "__main__":
    if sys.stdout is None:
        log = HOME / "last-run.log"
        sys.stdout = sys.stderr = log.open("w", encoding="utf8", buffering=1)
        print(datetime.now().isoformat())
    main()
