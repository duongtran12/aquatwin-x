"""Opt-in outbox for an operator-verified AWS allowance. No automatic provisioning."""

import base64
import hashlib
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4


def allowance(kind):
    if os.environ.get("AQUATWIN_" + kind.upper() + "_ENABLED") != "1":
        return None
    try:
        config = json.loads(Path(os.environ["AQUATWIN_ALLOWANCE_FILE"]).read_text(encoding="utf8"))[
            kind
        ]
        expires = datetime.fromisoformat(config["valid_until"])
        if not (
            expires > datetime.now(timezone.utc)
            and config["verified_free"] is True
            and config["region"]
            and config["account"]
            and config["evidence"]
            and 0 < config["requests"] <= 100
        ):
            return None
        if kind == "s3" and (not config["bucket"] or not 0 < config["max_bytes"] <= 52428800):
            return None
        if kind == "sns" and not (config["confirmed_test_mailbox"] is True and config["topics"]):
            return None
        return config
    except (OSError, KeyError, TypeError, ValueError):
        return None


def enabled(kind):
    return allowance(kind) is not None


def reserve(store, kind, config):
    stamp = time.time()
    with store.transaction(True) as db:
        # Never retry a publish when a prior worker might already have sent it.
        if kind == "sns":
            db.execute(
                """UPDATE cloud_jobs SET state='uncertain',owner=NULL
                          WHERE kind='sns' AND state='sending' AND available<?""",
                (stamp,),
            )
        db.execute(
            """UPDATE cloud_jobs SET state='failed',owner=NULL
                      WHERE kind=? AND state='sending' AND available<? AND attempts>=3""",
            (kind, stamp),
        )
        row = db.execute(
            """SELECT * FROM cloud_jobs WHERE kind=?
                        AND state IN ('sending','queued') AND available<=? AND attempts<3
                        ORDER BY rowid LIMIT 1""",
            (kind, stamp),
        ).fetchone()
        if not row:
            return None
        used = db.execute(
            "SELECT COALESCE(SUM(attempts),0) FROM cloud_jobs WHERE kind=?", (kind,)
        ).fetchone()[0]
        if used >= config["requests"]:
            return None
        job = dict(row)
        ref = job["reference"]
        if kind == "s3":
            photo = db.execute("SELECT sha,image FROM field_images WHERE id=?", (ref,)).fetchone()
            total = db.execute("""SELECT COALESCE(SUM(length(i.image)*j.attempts),0)
                              FROM cloud_jobs j JOIN field_images i ON j.reference=i.id WHERE j.kind='s3'""").fetchone()[
                0
            ]
            if not photo or total + len(photo["image"]) > config["max_bytes"]:
                return None
            job.update(dict(photo))
        else:
            notice = db.execute(
                """SELECT i.*,c.revision AS latest FROM inbox i
                                JOIN operation_cases c ON c.id=i.case_id WHERE i.id=?""",
                (ref,),
            ).fetchone()
            if not notice or notice["revision"] != notice["latest"] or notice["seen"]:
                db.execute(
                    "UPDATE cloud_jobs SET state='obsolete' WHERE reference=? AND kind=?",
                    (ref, kind),
                )
                return None
            job.update(dict(notice))
        job["owner"] = uuid4().hex
        db.execute(
            """UPDATE cloud_jobs SET state='sending',owner=?,attempts=attempts+1,available=?
                      WHERE kind=? AND reference=?""",
            (job["owner"], stamp + 60, kind, ref),
        )
        return job


def deliver(client, kind, job, config):
    if kind == "s3":
        checksum = base64.b64encode(hashlib.sha256(job["image"]).digest()).decode("ascii")
        if checksum != base64.b64encode(bytes.fromhex(job["sha"])).decode("ascii"):
            raise ValueError("Bad local digest")
        result = client.put_object(
            Bucket=config["bucket"],
            Key="rehearsal/" + job["reference"] + ".jpg",
            Body=job["image"],
            ContentType="image/jpeg",
            ChecksumSHA256=checksum,
            ExpectedBucketOwner=config["account"],
            ServerSideEncryption="AES256",
        )
        if result.get("ChecksumSHA256") != checksum:
            raise ValueError("Checksum mismatch")
    else:
        topic = config["topics"][job["role"]]
        if not topic.startswith(f"arn:aws:sns:{config['region']}:{config['account']}:"):
            raise ValueError("Wrong topic")
        task = {"low": "Kiểm tra lại điểm đo", "accept": "Có phiếu cần nhận"}[job["task"]]
        result = client.publish(
            TopicArn=topic,
            Subject="AquaTwin-X / L-Town",
            Message=f"Diễn tập {job['case_id'][:6]} · {task}. Mở Việc trong ca để đối chiếu.",
        )
        if not result.get("MessageId"):
            raise ValueError("No receipt")


def process(store, kind, client, config):
    job = reserve(store, kind, config)
    if not job:
        return
    state = "accepted"
    detail = None
    try:
        if allowance(kind) != config:
            raise ValueError("Expired or changed allowance")
        deliver(client, kind, job, config)
    except Exception as exc:
        detail = type(exc).__name__
        state = "uncertain" if kind == "sns" else "failed" if job["attempts"] >= 2 else "queued"
    with store.transaction(True) as db:
        db.execute(
            """UPDATE cloud_jobs SET state=?,detail=?,available=?,owner=NULL
                      WHERE kind=? AND reference=? AND owner=?""",
            (
                state,
                detail,
                time.time() + 30 * (2 ** job["attempts"]),
                kind,
                job["reference"],
                job["owner"],
            ),
        )


def worker(store, stop):
    import boto3
    from botocore.config import Config

    limits = Config(retries={"total_max_attempts": 1}, connect_timeout=3, read_timeout=7)
    while not stop.wait(10):
        for kind in ("s3", "sns"):
            config = allowance(kind)
            if not config:
                continue
            try:
                with store.transaction() as db:
                    pending = db.execute(
                        """SELECT 1 FROM cloud_jobs WHERE kind=? AND
                        state IN ('queued','sending') AND available<=? LIMIT 1""",
                        (kind, time.time()),
                    ).fetchone()
                    used = db.execute(
                        "SELECT COALESCE(SUM(attempts),0) FROM cloud_jobs WHERE kind=?", (kind,)
                    ).fetchone()[0]
                if not pending or used >= config["requests"]:
                    continue
                session = boto3.Session(region_name=config["region"])
                account = session.client("sts", config=limits).get_caller_identity()["Account"]
                if account == config["account"]:
                    process(store, kind, session.client(kind, config=limits), config)
            except Exception as exc:
                print("Outbox unavailable", kind, type(exc).__name__)
