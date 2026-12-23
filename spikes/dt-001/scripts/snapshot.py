"""Offline replay. Publish only complete, immutable, content-addressed snapshots."""

import hashlib
import json
import platform
import re
import tempfile
from collections import Counter
from pathlib import Path

import shapely

import normalize
from normalize import FOCUS_BOUNDS, OUTPUT, SOURCE, atomic_write, encode
from registry import SOURCE as RELEASE
from registry import check_history, compile_registry, require

PIN = {
    "raw": "1ceb74144e5517232118c9619b57bd9e162d6a405177800ae74438602d035ffa",
    "sidecar": "754bcd4988aaf82d5f825e638229aee7630aa0cddff75b91e9fe14113bd2affa",
    "normalized": "14afd91ae75fb81eae730851a4dd103856f187e37764a5a25456eefc2e1ba898",
}
BOUNDS = (-83.035, 39.990, -82.995, 40.025)
ACQUIRED = "2026-12-22T20:47:12.998439+00:00"
ARCHIVE = Path("data/local")
REVIEW = Path("registry/review.json")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def replay():
    raw = SOURCE.read_bytes()
    sidecar = SOURCE.with_suffix(".geojson.state").read_bytes()
    require(digest(raw) == PIN["raw"] and digest(sidecar) == PIN["sidecar"], "Raw or sidecar pin mismatch")
    state = json.loads(sidecar)
    require(state["last_release"] == RELEASE["release"] and state["last_run"] == ACQUIRED
            and state["backend"] == "geojson" and state["theme"] == "buildings" and state["type"] == "building"
            and tuple(state["bbox"][k] for k in ("xmin", "ymin", "xmax", "ymax")) == BOUNDS,
            "Sidecar metadata mismatch")
    require(platform.python_version() == "3.13.13" and shapely.__version__ == "2.1.2", "DT-001 toolchain required")
    normalized, report = normalize.normalize(json.loads(raw), RELEASE["release"], BOUNDS, FOCUS_BOUNDS)
    payload = encode(normalized)
    require(digest(payload) == PIN["normalized"] and (not OUTPUT.exists() or OUTPUT.read_bytes() == payload),
            "Normalized pin mismatch")
    return json.loads(payload)["features"], report


def bundle(review, features, provenance):
    registry, verified, background, omitted = compile_registry(review, features)
    counts = dict(Counter(b["status"] for b in registry["buildings"]))
    counts.update(drawable=len(features), verified=len(verified), background=len(background),
                  omitted=len(omitted), mapped=sum(bool(b["parts"]) for b in registry["buildings"]))
    # Hash the decisions in their canonical order, independently of file formatting.
    authored = dict(review, buildings=sorted(
        (dict(b, aliases=sorted(b["aliases"], key=encode)) for b in review["buildings"]), key=encode),
        links=sorted(review["links"], key=encode))
    manifest = dict(schema=1, source=RELEASE, counts=counts, omissions=omitted,
                    reviewSha256=digest(encode(authored)), **provenance)
    documents = {"registry.json": registry,
                 "verified.geojson": dict(type="FeatureCollection", features=verified),
                 "background.geojson": dict(type="FeatureCollection", features=background)}
    snapshot = digest(encode([manifest, documents]))
    files = {name: encode(dict(doc, snapshotId=snapshot)) for name, doc in documents.items()}
    manifest.update(snapshotId=snapshot, sha256={name: digest(data) for name, data in files.items()})
    files["manifest.json"] = encode(manifest)
    return snapshot, files


def validate(folder, snapshot):
    require(re.fullmatch("[0-9a-f]{64}", snapshot), "Invalid snapshot ID")
    manifest = json.loads((folder / "manifest.json").read_bytes())
    hashes = manifest.pop("sha256")
    require(manifest.pop("snapshotId") == snapshot, "Manifest mismatch")
    docs = {}
    for name in ("registry.json", "verified.geojson", "background.geojson"):
        data = (folder / name).read_bytes()
        require(digest(data) == hashes[name], f"Bad digest {name}")
        doc = json.loads(data)
        require(doc.pop("snapshotId") == snapshot, "Mixed snapshots")
        docs[name] = doc
    require(digest(encode([manifest, docs])) == snapshot, "Snapshot content mismatch")
    return dict(docs["registry.json"], snapshotId=snapshot)


def publish(archive, snapshot, files):
    root = archive / "snapshots"
    root.mkdir(parents=True, exist_ok=True)
    selector = archive / "current"
    target = root / snapshot
    with tempfile.TemporaryDirectory(dir=root) as stage:
        for name, data in files.items():
            (Path(stage) / name).write_bytes(data)
        registry = validate(Path(stage), snapshot)
        if selector.exists():
            previous = selector.read_text().strip()
            check_history(validate(root / previous, previous), registry)
        if target.exists():
            validate(target, snapshot)
        else:
            Path(stage).rename(target)
    atomic_write(selector, (snapshot + "\n").encode())


def main():
    features, report = replay()
    review = json.loads(REVIEW.read_bytes())
    provenance = dict(
        inputSha256=PIN, acquiredAt=ACQUIRED, acquisitionBounds=BOUNDS, focusBounds=FOCUS_BOUNDS,
        rawCount=report["rawFootprints"], excluded=report["excluded"], contributors=report["contributorDatasets"],
        sourceUrl="https://docs.overturemaps.org/getting-data/cloud-sources/",
        credits="Overture Maps Buildings · https://docs.overturemaps.org/attribution/#buildings",
        license="ODbL-1.0 https://opendatacommons.org/licenses/odbl/1-0/",
        tools=dict(python=platform.python_version(), shapely=shapely.__version__, geos=shapely.geos_version_string,
                   acquisition="Overture CLI 2.2.0"),
        scriptSha256={p.name: digest(p.read_bytes()) for p in map(Path, (
            "scripts/normalize.py", "scripts/registry.py", "scripts/snapshot.py"))},
        transformations=["DT-001 whole intersecting outlines, oriented rings, interior points",
                         "Reviewed release links and heights, otherwise source then floors × 3.5 m then 7 m display",
                         "Normalized WKB deduplication, verified first then lowest source key"],
    )
    snapshot, files = bundle(review, features, provenance)
    publish(ARCHIVE, snapshot, files)
    print(snapshot, json.loads(files["manifest.json"])["counts"])


if __name__ == "__main__":
    main()
