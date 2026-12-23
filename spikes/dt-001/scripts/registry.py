"""Review and reconcile one release of normalized, whole building outlines."""

import re
import unicodedata
from collections import defaultdict
from copy import deepcopy
from datetime import date

from shapely import Point, STRtree

from normalize import axis_number, encode, polygon_shape

SOURCE = dict(dataset="Overture Maps Buildings", theme="buildings", type="building", release="2026-12-16.0")
ID = re.compile(r"osu-columbus:bldg:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def text(value):
    return isinstance(value, str) and bool(value.strip())


def search_key(value):
    # Unicode default lowercase matches en-US. Keep symbols other than ampersand.
    value = unicodedata.normalize("NFKC", value).lower().replace("&", " and ")
    return " ".join("".join(" " if unicodedata.category(c)[0] == "P" else c for c in value).split())


def identities(review):
    date.fromisoformat(review["date"])
    require(text(review["reviewer"]) and review["source"] == SOURCE, "Invalid review or release")
    refs = review["references"]
    for label, url in refs.values():
        require(text(label) and url.startswith("https://"), "Missing public reference")
    records = {}
    index = defaultdict(set)
    for b in review["buildings"]:
        key = b["id"]
        require(ID.fullmatch(key) and key not in records, f"Duplicate or invalid identity {key}")
        require(b["identity"] in refs and text(b["name"]) and isinstance(b["aliases"], list), f"Missing identity evidence {key}")
        require(b["address"] is None or (text(b["address"]) and b["addressEvidence"] in refs), "Address")
        b["aliases"].sort(key=encode)
        records[key] = dict(**b, anchor=None, parts=[])
        if b["status"] == "retired":
            require(b["decision"] == "retire" and text(b["reason"]) and not b["aliases"], "Invalid retirement")
            continue
        require(b["status"] == "active" and b["decision"] in ("approve", "promote", "unavailable"), "Bad status")
        if b["decision"] == "unavailable":
            require(text(b["reason"]), "Missing geography reason")
        for alias in b["aliases"]:
            require(text(alias["name"]) and alias["evidence"] in refs, "Missing alias evidence")
        for name in [b["name"], *(a["name"] for a in b["aliases"])]:
            normalized = search_key(name)
            require(normalized, "Empty search key")
            index[normalized].add(key)
    for b in records.values():
        if "successor" in b:
            require(b["status"] == "retired" and records[b["successor"]]["status"] == "active", "Bad successor")
    require(index, "Empty active registry")
    return records, {k: sorted(ids) for k, ids in index.items()}


def check_history(previous, registry):
    current = {b["id"]: b for b in registry["buildings"]}
    for old in previous["buildings"]:
        key = old["id"]
        require(key in current, f"Dropped identity {key}")
        if old["status"] == "retired":
            require(current[key] == old, f"Reserved identity {key}")
    owners = {part["renderId"]: b["id"] for b in previous["buildings"] for part in b["parts"]}
    for b in current.values():
        for part in b["parts"]:
            owner = owners.get(part["renderId"])
            if owner and owner != b["id"]:
                change = part.get("correction", {})
                require(change.get("from") == owner and change.get("snapshotId") == previous["snapshotId"]
                        and text(change.get("reason")), "Missing reviewed reassignment")


def review_height(props, link):
    supplied, floors = props["sourceHeightM"], props["floorCount"]
    require(supplied is None or (axis_number(supplied) and supplied > 0), "Invalid height")
    require(floors is None or (type(floors) is int and floors > 0), "Invalid floors")
    kind = props.pop("heightSource")
    kind = "display_only" if kind == "default_estimate" else kind
    reason = {"source": "Supplied outline height", "floors_estimate": "Supplied floors × 3.5 m",
              "display_only": "No supplied height or floor count"}[kind]
    if link:
        kind, reason = link["heightKind"], link["rationale"]
        require(text(reason), "Height review required")
    if kind == "source":
        require(supplied is not None, "Missing source height")
        height = supplied
    elif kind == "floors_estimate":
        require(floors is not None, "Missing floor count")
        height = floors * 3.5
    else:
        require(kind == "display_only", "Unknown height kind")
        height = None
    props.update(heightKind=kind, heightM=height, displayHeightM=height or 7, rationale=reason)


def reconcile(features, links):
    """Verified first, then lexicographic GERS within this single release."""
    kept, omitted, shapes, outlines, seen = {}, [], {}, {}, set()
    for f in sorted(features, key=lambda f: (f["id"] not in links, f["id"])):
        rid = f["id"]
        p = f["properties"]
        source = p["source"]
        require(rid == "overture:" + source["id"] and rid not in seen, f"Invalid render ID {rid}")
        seen.add(rid)
        require(source["dataset"] == SOURCE["dataset"] and source["release"] == SOURCE["release"]
                and type(source["version"]) is int and source["version"] > 0, "Source mismatch")
        source.update(theme=SOURCE["theme"], type=SOURCE["type"], upstreamId=source.pop("id"))
        source["contributors"].sort(key=encode)
        geom = polygon_shape(f["geometry"])
        key = geom.normalize().wkb
        if key in outlines:
            require(rid not in links, "Competing verified duplicates")
            omitted.append(dict(renderId=rid, duplicateOf=outlines[key], reason="identical outline"))
            continue
        outlines[key] = rid
        shapes[rid] = geom
        kept[rid] = f
        anchor = p["anchor"]
        require(len(anchor) == 2 and all(map(axis_number, anchor)) and geom.contains(Point(anchor)),
                f"Non-interior anchor {rid}")
        link = links.get(rid)
        review_height(p, link)
        p["canonicalId"] = None
        if link:
            require(link["anchor"] == anchor and type(link["version"]) is int
                    and link["version"] == source["version"], f"Stale review {rid}")
            p["canonicalId"] = link["canonicalId"]
    keys = list(shapes)
    tree = STRtree(list(shapes.values()))
    for rid in links:
        require(rid in kept, f"Dangling link {rid}")
        for i in tree.query(shapes[rid]):
            other = keys[i]
            if other != rid:
                require(shapes[rid].intersection(shapes[other]).area == 0, f"Review overlap {rid} / {other}")
    return kept, omitted


def compile_registry(review, features):
    review = deepcopy(review)
    records, index = identities(review)
    links = {}
    for link in review["links"]:
        rid = "overture:" + link["upstreamId"]
        require(rid not in links and link["canonicalId"] in records, f"Duplicate or dangling link {rid}")
        require(link["role"] in ("primary", "additional") and text(link["boundary"])
                and link["exterior"] in review["references"]
                and link["exterior"] != records[link["canonicalId"]]["identity"], f"Missing review {rid}")
        links[rid] = link
    kept, omitted = reconcile(deepcopy(features), links)
    verified, background = [], []
    for rid, f in sorted(kept.items()):
        if rid not in links:
            background.append(f)
            continue
        link = links[rid]
        records[link["canonicalId"]]["parts"].append({**link, **f["properties"], "renderId": rid})
        verified.append(f)
    for b in records.values():
        if b["decision"] in ("retire", "unavailable"):
            require(not b["parts"], "Links on retired or unavailable identity")
        else:
            primaries = [part for part in b["parts"] if part["role"] == "primary"]
            require(len(primaries) == 1, f"Expected one primary for {b['name']}")
            b["anchor"] = primaries[0]["anchor"]
    require(len(verified) + len(background) + len(omitted) == len(features), "Footprint count")
    registry = {k: v for k, v in review.items() if k not in ("buildings", "links")}
    registry.update(buildings=[records[k] for k in sorted(records)], aliasIndex=index)
    return registry, verified, background, omitted
