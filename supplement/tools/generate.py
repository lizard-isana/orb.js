"""Build the optional HIP catalogues from an unmodified local HYG 4.2 archive."""
import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHA256 = "5ca9431ff364c8002a4a3efa91b2b9296746aea1543374db4cb6b4fab049d601"
LIMITS = {"short": 5.0, "mid": 6.1, "long": 6.5}


def read_hyg(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA256:
        raise SystemExit("Unexpected SHA-256. Supply the original hygdata_v42.csv.gz.")
    with gzip.open(path, "rt", encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            if not row["hip"] or float(row["mag"]) >= LIMITS["long"]:
                continue
            yield {
                "hip": int(row["hip"]),
                "hd": int(row["hd"]) if row["hd"] else None,
                "proper": row["proper"] or None,
                "ra": float(row["ra"]),
                "dec": float(row["dec"]),
                "mag": float(row["mag"]),
                "spect": row["spect"] or None,
                "ci": float(row["ci"]) if row["ci"] else None,
                "pmra": float(row["pmra"]),
                "pmdec": float(row["pmdec"]),
            }


def catalogues(path):
    stars = sorted(read_hyg(path), key=lambda s: (s["mag"], s["hip"]))
    available = {s["hip"] for s in stars}
    if len(available) != len(stars):
        raise SystemExit("Duplicate HIP in HYG selection")
    figures = json.loads((ROOT / "constellations/lines.json").read_text(encoding="utf-8"))
    required = {hip for f in figures.values() for edge in f["lines"] for hip in edge}
    if required - available:
        raise SystemExit(f"Missing line endpoints: {sorted(required - available)}")
    return {
        name: [s for s in stars if s["mag"] < limit or s["hip"] in required]
        for name, limit in LIMITS.items()
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="hygdata_v42.csv.gz")
    parser.add_argument("--check", action="store_true", help="compare without writing")
    args = parser.parse_args()
    stale = []
    for name, rows in catalogues(args.archive).items():
        path = ROOT / "stars" / (name + ".json")
        lines = (json.dumps(s, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
                 for s in rows)
        data = ("[\n" + ",\n".join(lines) + "\n]\n").encode("utf-8")
        if args.check:
            if not path.exists() or path.read_bytes() != data:
                stale.append(path.name)
        else:
            path.write_bytes(data)
        print(f"{path.name}: {len(rows)} stars, {len(data)} bytes")
    if stale:
        raise SystemExit("Out of date: " + ", ".join(stale))


if __name__ == "__main__":
    main()
