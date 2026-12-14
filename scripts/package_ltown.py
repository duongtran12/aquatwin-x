"""Build a local rehearsal kit from tracked sources and explicitly allowlisted evidence."""
import argparse
import hashlib
import io
from pathlib import Path
import subprocess
import zipfile

from simulation.ltown.config import DATA, OUTPUT, load, sha


def package(sample, images, evidence, destination):
    checks = load(sample / "checksums.json")
    benchmark = load(evidence / "final/benchmark.json")
    assert benchmark["model"] == load(sample / "processed/ltown/detector.json")["model_version"]
    assert "ltown-keys.json" not in checks
    prefix = "source/data/processed/ltown/" + evidence.name + "/"
    sources = subprocess.check_output(["git", "archive", "--format=zip", "HEAD"])
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(destination, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=5) as out:
        with zipfile.ZipFile(io.BytesIO(sources)) as archive:
            for name in archive.namelist():
                if not name.endswith("/"):
                    out.writestr("source/" + name, archive.read(name))
            out.writestr("HUONG-DAN.md", archive.read("docs/ltown-delivery.md"))
        out.writestr("COMMIT.txt", commit + "\n")
        out.write(images, "images.tar", compress_type=zipfile.ZIP_STORED)
        for name, checksum in checks.items():
            f = (sample / name).resolve()
            assert f.is_relative_to(sample.resolve()) and sha(f.read_bytes()) == checksum
            out.write(f, "sample/" + name)
        out.write(sample / "checksums.json", "sample/checksums.json")
        for channel, checksum in benchmark["annual"]["hashes"].items():
            name = "ltown_2019_" + channel + "_simulated.csv"
            f = DATA / "processed/open-data-audit" / name
            assert sha(f.read_bytes()) == checksum
            out.write(f, "source/data/processed/open-data-audit/" + name)
        for pattern in ("lt1*.*", "ga.json", "report.*", "print-*.png", "work.txt", "notice.txt",
                        "check2/tabs.*", "benchmark.json", "release-*.txt", "frontend-test.txt",
                        "benchmark-release.txt", "packages.txt", "final/*"):
            for f in evidence.glob(pattern):
                if f.is_file():
                    out.write(f, prefix + f.relative_to(evidence).as_posix())
        for name in ("lt09-evidence.json", "lt09-demo.webm", "lt09-offline.html"):
            out.write(OUTPUT / "run-2026-12-14T18-14-52-502Z" / name, "regression/" + name)
    with zipfile.ZipFile(destination) as packaged:
        assert packaged.testzip() is None
        assert len(packaged.namelist()) == len(set(packaged.namelist()))
        assert all(Path(n).name not in ("ltown-keys.json", ".env") for n in packaged.namelist())
        print("Verified", len(packaged.namelist()), "entries", destination.stat().st_size, "bytes")
    with destination.open("rb") as f:
        checksum = hashlib.file_digest(f, "sha256").hexdigest()
    destination.with_suffix(".sha256").write_text(checksum + "  " + destination.name + "\n", encoding="ascii")
    print(commit, checksum)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for name in ("sample", "images", "evidence", "destination"):
        parser.add_argument(name, type=Path)
    package(**vars(parser.parse_args()))
