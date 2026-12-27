"""Extract reviewed records from a pinned MDN Browser Compatibility Data release."""
import argparse
import base64
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "web/data/compat.json"
SETTINGS = ROOT / "config/selection.json"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def extract(archive, settings):
    digest = base64.b64encode(hashlib.sha512(archive).digest()).decode()
    require("sha512-" + digest == settings["integrity"], "Archive failed pinned integrity check")
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as package:
        return json.load(package.extractfile("package/data.json"))


def transform(source, cfg):
    meta = source["__meta"]
    require(meta["version"] == cfg["version"], "Unexpected MDN release")
    cutoff = dt.date.fromisoformat(meta["timestamp"][:10])
    browsers, features, choices = {}, {}, set()
    for key in cfg["browsers"]:
        family = source["browsers"][key]
        rows = []
        for version, row in family["releases"].items():
            if row["status"] not in ("retired", "esr", "current"):
                continue
            if dt.date.fromisoformat(row["release_date"]) > cutoff:
                continue
            rows.append([version, row["release_date"], row["index"]])
            choices.add(key + "-" + version)
        rows.sort(key=lambda a: a[2])
        require(rows and len({r[2] for r in rows}) == len(rows), "Empty or repeated release index")
        browsers[key] = {"name": family["name"], "versions": rows}
    for prop, (label, value, note) in cfg["features"].items():
        require(re.fullmatch("[a-z-]+", prop) and not re.search(r"[;{}]|url\s*\(", value, re.I), "Invalid example")
        record = source["css"]["properties"][prop]["__compat"]
        support = {}
        for family in browsers:
            raw = record["support"][family]
            rules = []
            for rule in raw if isinstance(raw, list) else [raw]:
                # Do not guess at ambiguous, flagged, renamed or partial support.
                require(isinstance(rule, dict) and not any(rule.get(k) for k in
                        ("flags", "alternative_name", "partial_implementation")), f"Review {family}/{prop}")
                start, stop, prefix = rule["version_added"], rule.get("version_removed"), rule.get("prefix", "")
                if start is False:
                    require(isinstance(raw, dict), "Unexpected combination of support states")
                    continue
                require(f"{family}-{start}" in choices, f"Unknown introduction {family}/{prop} {start}")
                if stop is not None:
                    require(f"{family}-{stop}" in choices, f"Unknown removal {family}/{prop} {stop}")
                require(not prefix or re.fullmatch("-[a-z]+-", prefix), "Invalid prefix")
                rules.append({"from": start, "until": stop, "prefix": prefix})
            support[family] = rules
        features[prop] = {"label": label, "value": value, "note": note, "support": support}
    require(cfg["examples"], "Add a default comparison")
    for name, left, right, feature, prefix in cfg["examples"]:
        require(name and left in choices and right in choices and feature in features
                and isinstance(prefix, bool), f"Broken example {name}")
    return {"version": meta["version"], "edition": cutoff.isoformat(), "browsers": browsers,
            "features": features, "examples": cfg["examples"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use a local copy of the release tarball")
    args = parser.parse_args()
    cfg = json.loads(SETTINGS.read_text(encoding="utf-8"))
    if args.archive:
        archive = args.archive.read_bytes()
    else:
        url = "https://registry.npmjs.org/@mdn/browser-compat-data/-/browser-compat-data-" + cfg["version"] + ".tgz"
        with urlopen(url, timeout=60) as response:
            archive = response.read()
    data = transform(extract(archive, cfg), cfg)
    stage = TARGET.with_suffix(".tmp")
    stage.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    stage.replace(TARGET)
    print(len(data["features"]), "properties,", sum(len(b["versions"]) for b in data["browsers"].values()), "releases")


if __name__ == "__main__":
    main()
