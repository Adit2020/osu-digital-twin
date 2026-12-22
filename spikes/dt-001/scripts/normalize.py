"""Validate and normalize a local Overture Buildings extract for the campus spike."""

import hashlib
import json
import math
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

from shapely import box, is_valid_reason, orient_polygons
from shapely.geometry import mapping, shape


SOURCE = Path("data/raw/campus-buildings.geojson")
OUTPUT = Path("public/generated/buildings.geojson")
REPORT = Path("data/local/coverage.json")
FOCUS_BOUNDS = (-83.035, 39.991, -83.005, 40.012)
FLOOR_HEIGHT_METERS = 3.5
DEFAULT_DISPLAY_METERS = 7.0
LICENSE = "ODbL-1.0"


def axis_number(value):
    return type(value) in (int, float) and math.isfinite(value)


def polygon_shape(geometry):
    if not isinstance(geometry, dict) or geometry.get("type") not in ("Polygon", "MultiPolygon"):
        raise ValueError("Expected Polygon or MultiPolygon")

    polygons = geometry.get("coordinates")
    if geometry["type"] == "Polygon":
        polygons = [polygons]
    if not polygons or not isinstance(polygons, list):
        raise ValueError("Missing polygons")

    for polygon in polygons:
        if not polygon or not isinstance(polygon, list):
            raise ValueError("Missing polygon rings")
        for ring in polygon:
            if not isinstance(ring, list) or len(ring) < 4 or ring[0] != ring[-1]:
                raise ValueError("Unclosed or undersized linear ring")
            for point in ring:
                if (
                    not isinstance(point, list)
                    or len(point) != 2
                    or not all(axis_number(axis) for axis in point)
                    or not -180 <= point[0] <= 180
                    or not -90 <= point[1] <= 90
                ):
                    raise ValueError("Invalid WGS84 longitude/latitude position")

    footprint = shape(geometry)
    if not footprint.is_valid:
        raise ValueError(is_valid_reason(footprint).partition("[")[0])
    return footprint


def height_fields(properties):
    height = properties.get("height")
    source_height = height if axis_number(height) and height > 0 else None
    floors = properties.get("num_floors")
    floor_count = floors if type(floors) is int and floors > 0 else None
    if source_height is not None:
        return source_height, floor_count, source_height, "source"
    if floor_count is not None:
        return None, floor_count, floor_count * FLOOR_HEIGHT_METERS, "floors_estimate"
    return None, None, DEFAULT_DISPLAY_METERS, "default_estimate"


def normalize(collection, release, acquisition_bounds, focus_bounds):
    if collection.get("type") != "FeatureCollection" or not isinstance(collection.get("features"), list):
        raise ValueError("Input must be a GeoJSON FeatureCollection")

    raw_features = collection["features"]
    ids = Counter(feature.get("id") for feature in raw_features if isinstance(feature.get("id"), str))
    geometries = defaultdict(list)
    exclusions = Counter()
    invalid_geometry = Counter()
    features = []
    acquisition_box = box(*acquisition_bounds)
    focus_box = box(*focus_bounds)
    for feature in raw_features:
        source_id = feature.get("id")
        if feature.get("type") != "Feature" or not isinstance(source_id, str) or not source_id.strip():
            exclusions["invalidFeatureOrId"] += 1
            continue
        if ids[source_id] > 1:
            exclusions["duplicateSourceId"] += 1
            continue
        try:
            footprint = polygon_shape(feature.get("geometry"))
        except ValueError as error:
            invalid_geometry[str(error)] += 1
            exclusions["invalidGeometry"] += 1
            continue
        if not footprint.intersects(acquisition_box):
            exclusions["outsideAcquisitionBounds"] += 1
            continue
        if not footprint.intersects(focus_box):
            exclusions["outsideFocusBounds"] += 1
            continue

        properties = feature.get("properties") or {}
        if properties.get("is_underground") is True:
            exclusions["entirelyUnderground"] += 1
            continue

        raw_name = (properties.get("names") or {}).get("primary")
        name = raw_name.strip() if isinstance(raw_name, str) and raw_name.strip() else None
        source_height, floors, display_height, height_source = height_fields(properties)
        anchor = footprint.representative_point()
        geometries[footprint.normalize().wkb].append(source_id)
        features.append({
            "type": "Feature",
            "id": f"overture:{source_id}",
            "geometry": mapping(orient_polygons(footprint)),
            "properties": {
                "canonicalId": None,
                "name": name,
                "anchor": [anchor.x, anchor.y],
                "sourceHeightM": source_height,
                "floorCount": floors,
                "displayHeightM": display_height,
                "heightSource": height_source,
                "source": {
                    "dataset": "Overture Maps Buildings",
                    "release": release,
                    "license": LICENSE,
                    "id": source_id,
                    "version": properties.get("version"),
                    "contributors": properties.get("sources") or [],
                },
            },
        })

    features.sort(key=lambda feature: feature["id"])
    props = [feature["properties"] for feature in features]
    height_sources = Counter(p["heightSource"] for p in props)
    coverage = {
        "sourceHeight": height_sources["source"],
        "floorCount": sum(p["floorCount"] is not None for p in props),
        "sourceName": sum(p["name"] is not None for p in props),
    }
    report = {
        "acquisitionBounds": acquisition_bounds,
        "focusBounds": focus_bounds,
        "rawFootprints": len(raw_features),
        "renderedFootprints": len(features),
        "excluded": dict(exclusions),
        "invalidGeometryReasons": dict(invalid_geometry),
        "exactOverlapSourceIds": sorted(sorted(group) for group in geometries.values() if len(group) > 1),
        "attributeCounts": coverage,
        "attributePercentages": {
            key: round(count / len(features) * 100, 2) if features else None
            for key, count in coverage.items()
        },
        "renderHeightBreakdown": {
            key: height_sources[key] for key in ("source", "floors_estimate", "default_estimate")
        },
        "contributorDatasets": sorted({
            entry["dataset"] for p in props for entry in p["source"]["contributors"] if entry.get("dataset")
        }),
        "floorEstimateMetersPerFloor": FLOOR_HEIGHT_METERS,
        "defaultDisplayHeightMeters": DEFAULT_DISPLAY_METERS,
    }
    return {"type": "FeatureCollection", "features": features}, report


def encode(document):
    return (json.dumps(document, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode()


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
        temporary_path = Path(file.name)
        try:
            file.write(content)
            file.close()
            temporary_path.replace(path)
        finally:
            temporary_path.unlink(missing_ok=True)


def main():
    raw = SOURCE.read_bytes()
    state = json.loads(SOURCE.with_suffix(".geojson.state").read_text())
    if state["theme"] != "buildings" or state["type"] != "building" or not state["last_release"]:
        raise ValueError("Expected sidecar metadata for a pinned Overture building release")
    bounds = tuple(state["bbox"][key] for key in ("xmin", "ymin", "xmax", "ymax"))
    if not box(*bounds).covers(box(*FOCUS_BOUNDS)):
        raise ValueError("The acquisition bounds do not cover the campus focus area")
    buildings, report = normalize(json.loads(raw), state["last_release"], bounds, FOCUS_BOUNDS)
    if not buildings["features"]:
        raise ValueError("No valid exterior footprints within campus focus bounds")

    payload = encode(buildings)
    report.update({
        "sourceUrl": "https://docs.overturemaps.org/getting-data/cloud-sources/",
        "sourceRelease": state["last_release"],
        "acquiredAt": state["last_run"],
        "license": LICENSE,
        "licenseUrl": "https://opendatacommons.org/licenses/odbl/1-0/",
        "attributionUrl": "https://docs.overturemaps.org/attribution/#buildings",
        "rawBytes": len(raw),
        "rawSha256": hashlib.sha256(raw).hexdigest(),
        "normalizedBytes": len(payload),
        "normalizedSha256": hashlib.sha256(payload).hexdigest(),
    })
    atomic_write(OUTPUT, payload)
    summary = json.dumps(report, sort_keys=True, indent=2) + "\n"
    atomic_write(REPORT, summary.encode())
    print(summary, end="")


if __name__ == "__main__":
    main()
