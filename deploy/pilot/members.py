"""Create/revoke opaque, individually expiring pilot codes. Never print the codes."""
import argparse
import hashlib
import json
import os
import secrets
import sqlite3
from datetime import datetime
from pathlib import Path

if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("output",type=Path)
    cli.add_argument("--expires",required=True)
    cli.add_argument("--members",nargs="+",required=True,metavar="NAME=ROLE")
    args=cli.parse_args()
    expiry=datetime.fromisoformat(args.expires)
    if expiry.tzinfo is None or expiry.timestamp()<=datetime.now().timestamp():
        cli.error("A future date with timezone is required")
    args.output.mkdir(mode=0o700,parents=True,exist_ok=False)
    secret={}
    with sqlite3.connect(args.output/"members.db") as db:
        db.execute("""CREATE TABLE members(username TEXT PRIMARY KEY,role TEXT NOT NULL,
                   digest TEXT UNIQUE NOT NULL,enabled INTEGER DEFAULT 1,expires INTEGER NOT NULL)""")
        for item in args.members:
            name,role=item.split("=",1)
            if role not in {"field","lead","engineer","viewer"} or not name.replace("-","").isalnum():
                cli.error("Invalid username or role")
            code=secrets.token_urlsafe(32)
            db.execute("INSERT INTO members(username,role,digest,expires) VALUES(?,?,?,?)",
                       (name,role,hashlib.sha256(code.encode()).hexdigest(),int(expiry.timestamp())))
            secret[name]=code
    with open(os.open(args.output/"private.json",os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),"w") as f:
        json.dump(secret,f,indent=2)
