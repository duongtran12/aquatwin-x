"""Local rehearsal installation and offline recovery, never overwrite an existing store."""
import argparse
import os
from contextlib import closing
import json
from pathlib import Path
import secrets
import shutil
import sqlite3
from tempfile import TemporaryDirectory

from .config import DATA, INP, INP_SHA, OUTPUT, load, sha, write
from .detector import MODEL, load_model
from .prepare import prepare
from .dataset import build
from .train import train, test
from .validate_dataset import validate
from backend.app.access import ROLES


def setup():
    if not INP.exists():
        prepare()
    if sha(INP.read_bytes()) != INP_SHA:
        raise ValueError("L-Town network version mismatch")
    if not MODEL.exists():
        if not (OUTPUT/"dataset/manifest.json").exists():
            build(workers=4)
        validate()
        train()
        test()
    else:
        validate()
    load_model()
    keys = DATA/"ltown-keys.json"
    if not keys.exists():
        with keys.open("x") as f:
            json.dump({role:secrets.token_urlsafe(24) for role in ROLES},f,indent=2)
        keys.chmod(0o600)
    if os.getenv("AQUATWIN_PREPARE_EXAMPLES") == "1":
        from .examples import prepare_examples
        prepare_examples()
        from backend.app.services.normal import warm
        warm()


def hashes(root):
    return {str(p.relative_to(root)):sha(p.read_bytes()) for p in sorted(root.rglob("*"))
            if p.is_file() and p != root/"checksums.json"}


def check(root):
    if hashes(root) != load(root/"checksums.json"):
        raise ValueError("Backup checksum mismatch")
    with closing(sqlite3.connect(root/"aquatwin_history.db")) as db:
        if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("DB integrity check failed")
        print("Cases",db.execute("SELECT COUNT(*) FROM operation_cases").fetchone()[0])
    load_model(root/"processed/ltown/detector.json")


def backup(destination):
    destination.parent.mkdir(exist_ok=True,parents=True)
    if destination.exists():
        raise FileExistsError(destination)
    with TemporaryDirectory(dir=destination.parent) as tmp:
        root = Path(tmp)/"snapshot"
        root.mkdir()
        name = "aquatwin_history.db"
        with closing(sqlite3.connect(DATA/name)) as src, closing(sqlite3.connect(root/name)) as dst:
            src.backup(dst)
        for folder in ("networks","valves","processed/ltown/dataset"):
            shutil.copytree(DATA/folder,root/folder)
        for name in ("detector.json","evaluation.json","validation.json"):
            shutil.copy2(OUTPUT/name,root/"processed/ltown"/name)
        write(root/"checksums.json",hashes(root))
        check(root)
        root.rename(destination)


def restore(source, target):
    check(source)
    if target.exists():
        raise FileExistsError("Restore only into a new data directory")
    target.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as tmp:
        staging=Path(tmp)/"restored"
        shutil.copytree(source,staging)
        check(staging)
        (staging/"checksums.json").unlink()
        staging.rename(target)


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("command",choices=("setup","backup","restore"))
    cli.add_argument("paths",nargs="*",type=Path)
    args=cli.parse_args()
    {"setup":setup,"backup":backup,"restore":restore}[args.command](*args.paths)
