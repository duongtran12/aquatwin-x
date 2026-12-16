"""Portable, authenticated snapshot. Run off-host from a stopped pilot copy."""

import argparse
import re
import secrets
import sqlite3
from contextlib import ExitStack, closing
from datetime import UTC, datetime
from getpass import getpass
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

from .config import INP_SHA, NETWORK, load, sha, write
from .detector import load_model

MAGIC = b"ATX-VH21-1"
FILES = [
    "networks/" + NETWORK + ".inp",
    "valves/" + NETWORK + "_valves.json",
    "processed/ltown/detector.json",
    "processed/ltown/validation.json",
    "processed/ltown/evaluation.json",
]
DB = "aquatwin_history.db"
MEMBERS = "members.db"


def key(passphrase, salt):
    if len(passphrase) < 20:
        raise ValueError("Use a separate recovery passphrase of at least 20 characters")
    return AESGCM(
        Scrypt(salt=salt, length=32, n=2**15, r=8, p=1).derive(passphrase.encode())
    )


def connect(path):
    return sqlite3.connect(path.resolve().as_uri() + "?mode=rw", uri=True, timeout=2)


def inventory(root):
    for name in (DB, MEMBERS, "ltown-examples.db"):
        if name == "ltown-examples.db" and not (root / name).exists():
            continue
        with closing(connect(root / name)) as db:
            if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("Database integrity failed")
    with closing(connect(root / DB)) as db, closing(connect(root / MEMBERS)) as users:
        counts = {
            table: db.execute("SELECT count(*) FROM " + table).fetchone()[0]
            for table in (
                "operation_cases",
                "operation_events",
                "investigations",
                "field_images",
                "documents",
                "inbox",
                "work_review",
                "work_audit",
                "cloud_jobs",
            )
        }
        counts["last_update"] = db.execute(
            "SELECT max(json_extract(payload,'$.updated_at')) FROM operation_cases"
        ).fetchone()[0]
        counts["last_event_row"] = db.execute(
            "SELECT max(rowid) FROM operation_events"
        ).fetchone()[0]
        for table in ("members", "teams", "devices", "sessions", "invitations"):
            counts[table] = users.execute("SELECT count(*) FROM " + table).fetchone()[0]
        for sql in (
            "SELECT sha,pdf FROM documents WHERE pdf IS NOT NULL",
            "SELECT sha,image FROM field_images",
            "SELECT sha,image FROM survey_images",
        ):
            for stamp, content in db.execute(sql):
                if stamp != sha(content):
                    raise ValueError("Evidence hash mismatch")
        return counts


def files(root):
    names = FILES + [
        DB,
        MEMBERS,
        "release.json",
        "processed/ltown/dataset/manifest.json",
    ]
    if (root / "ltown-examples.db").exists():
        names.append("ltown-examples.db")
    for g in load(root / "processed/ltown/dataset/manifest.json")["groups"]:
        if not re.fullmatch(r"series-\d+\.npz", g["file"]):
            raise ValueError("Unexpected series path")
        name = "processed/ltown/dataset/" + g["file"]
        names.extend([name, name[:-4] + ".labels.json"])
    return names


def verify(root):
    meta = load(root / "inventory.json")
    actual = {name: sha((root / name).read_bytes()) for name in files(root)}
    if actual != meta["files"] or inventory(root) != meta["counts"]:
        raise ValueError("Recovery inventory mismatch")
    if sha((root / FILES[0]).read_bytes()) != INP_SHA:
        raise ValueError("Network version mismatch")
    load_model(root / FILES[2])
    return meta


def snapshot(data, members, release, destination, passphrase):
    if destination.exists():
        raise FileExistsError(destination)
    if not re.fullmatch("[a-f0-9]{40}", release):
        raise ValueError("Use full release commit")
    with TemporaryDirectory(dir=destination.parent) as d:
        root = Path(d)
        dbs = {DB: data / DB, MEMBERS: members}
        if (data / "ltown-examples.db").is_file():
            dbs["ltown-examples.db"] = data / "ltown-examples.db"
        with ExitStack() as stack:
            for src in dbs.values():
                stack.enter_context(closing(connect(src))).execute("BEGIN IMMEDIATE")
            cutoff = datetime.now(UTC).isoformat()
            for name, src in dbs.items():
                with (
                    closing(connect(src)) as source,
                    closing(sqlite3.connect(root / name)) as target,
                ):
                    source.backup(target)
        write(
            root / "release.json",
            {
                "commit": release,
                "captured_utc": cutoff,
                "network": NETWORK,
                "external_services": False,
                "config": "deploy/pilot/compose.yml at pinned commit",
                "external_keys": ["access", "admin", "push", "gemini"],
            },
        )
        path = "processed/ltown/dataset/manifest.json"
        (root / path).parent.mkdir(parents=True)
        (root / path).write_bytes((data / path).read_bytes())
        for name in files(root):
            if not (root / name).exists():
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                (root / name).write_bytes((data / name).read_bytes())
        meta = {
            "files": {n: sha((root / n).read_bytes()) for n in files(root)},
            "counts": inventory(root),
        }
        write(root / "inventory.json", meta)
        verify(root)
        stream = BytesIO()
        with ZipFile(stream, "w", compression=ZIP_DEFLATED) as z:
            for name in [*files(root), "inventory.json"]:
                z.write(root / name, name)
        salt, nonce = secrets.token_bytes(16), secrets.token_bytes(12)
        cipher = key(passphrase, salt)
        payload = cipher.encrypt(nonce, stream.getvalue(), MAGIC)
        bundle = root / "sealed"
        bundle.write_bytes(MAGIC + salt + nonce + payload)
        if unpack(bundle, passphrase) != stream.getvalue():
            raise ValueError("Failed to verify ciphertext")
        with destination.open("xb") as target:
            target.write(bundle.read_bytes())
        return meta["counts"]


def unpack(source, passphrase):
    raw = source.read_bytes()
    n = len(MAGIC)
    if not raw.startswith(MAGIC):
        raise ValueError("Unknown backup format")
    return key(passphrase, raw[n : n + 16]).decrypt(
        raw[n + 16 : n + 28], raw[n + 28 :], MAGIC
    )


def restore(source, target, passphrase):
    if target.exists():
        raise FileExistsError(target)
    with TemporaryDirectory(dir=target.parent) as d:
        root = Path(d) / "candidate"
        with ZipFile(BytesIO(unpack(source, passphrase))) as bundle:
            for name in bundle.namelist():
                if (
                    not re.fullmatch("[A-Za-z0-9_./-]+", name)
                    or ".." in name
                    or name.startswith("/")
                ):
                    raise ValueError("Invalid path")
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open("xb") as f:
                    f.write(bundle.read(name))
        meta = verify(root)
        with closing(connect(root / MEMBERS)) as db, db:
            db.execute("DELETE FROM sessions")
            db.execute("DELETE FROM devices")
            db.execute(
                "UPDATE invitations SET consumed=unixepoch() WHERE consumed IS NULL"
            )
        with closing(connect(root / DB)) as db, db:
            db.execute(
                "UPDATE cloud_jobs SET state='review' WHERE state NOT IN ('sent','done')"
            )
        write(root / "recovered.json", inventory(root))
        root.rename(target)
        return meta["counts"]


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    sub = cli.add_subparsers(dest="operation", required=True)
    save = sub.add_parser("snapshot")
    save.add_argument("data", type=Path)
    save.add_argument("members", type=Path)
    save.add_argument("commit")
    save.add_argument("output", type=Path)
    recover = sub.add_parser("restore")
    recover.add_argument("bundle", type=Path)
    recover.add_argument("target", type=Path)
    a = cli.parse_args()
    secret = getpass("Recovery passphrase: ")
    if a.operation == "snapshot":
        if getpass("Confirm: ") != secret:
            cli.error("Mismatched passphrases")
        print(snapshot(a.data, a.members, a.commit, a.output, secret))
    else:
        print(restore(a.bundle, a.target, secret))
