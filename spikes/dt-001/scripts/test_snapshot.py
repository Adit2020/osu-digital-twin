import json
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path

from normalize import encode
from registry import SOURCE, compile_registry, search_key
from snapshot import bundle, publish, validate


def identity(i):
    return f"osu-columbus:bldg:00000000-0000-4000-8000-{i:012d}"


def square(x):
    return [[x, 0], [x+1, 0], [x+1, 1], [x, 1], [x, 0]]


def feature(i):
    return dict(type="Feature", id=f"overture:{i}", geometry=dict(type="Polygon", coordinates=[square(i)]),
                properties=dict(name=None, anchor=[i+.5, .5], sourceHeightM=None, floorCount=2,
                                heightSource="floors_estimate", source=dict(**SOURCE, id=str(i),
                                                                           version=1, contributors=[])))


def building(i):
    return dict(id=identity(i), status="active", decision="approve", identity="op", name=f"Test {i}",
                aliases=[dict(name="A & B", evidence="op")], address=None)


def link(i, owner, role="primary"):
    return dict(canonicalId=identity(owner), upstreamId=str(i), role=role, version=1, boundary="checked",
                exterior="map", heightKind="floors_estimate", rationale="Two floors", anchor=[i+.5, .5])


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        self.review = dict(reviewer="Fixture", date="2026-12-23", source=SOURCE,
                           references={"op": ["Operator", "https://example.org"],
                                       "map": ["Map", "https://example.org/map"]},
                           buildings=[building(1), building(2)],
                           links=[link(1, 1), link(2, 1, "additional"), link(3, 2)])
        self.features = [feature(i) for i in range(1, 5)]

    def output(self):
        return bundle(self.review, self.features, {})

    def test_group_and_collision_permutations(self):
        original = self.output()
        self.review["links"].reverse()
        self.review["buildings"].reverse()
        self.features.reverse()
        self.assertEqual(original, self.output())
        registry = json.loads(original[1]["registry.json"])
        self.assertEqual(registry["aliasIndex"][search_key(" Ａ &...B")], [identity(1), identity(2)])
        first = registry["buildings"][0]
        self.assertEqual(first["anchor"], [1.5, .5])
        self.assertEqual([p["renderId"] for p in first["parts"]], ["overture:1", "overture:2"])
        self.assertEqual(first["parts"][0]["heightM"], 7)

    def test_rejections(self):
        for mutation in (
            lambda r: r["buildings"].append(building(1)),
            lambda r: r["links"].append(link(1, 2)),
            lambda r: r["links"].append(link(4, 9)),
            lambda r: r["links"].append(link(9, 1, "additional")),
            lambda r: r["links"].pop(0),
            lambda r: r["links"][1].update(role="primary"),
            lambda r: r["links"][0].update(anchor=[1, 0]),
            lambda r: r["links"][0].update(version=2),
            lambda r: r["links"][0].update(heightKind="source"),
            lambda r: r["buildings"][0].update(decision="unavailable", reason="closed"),
        ):
            candidate = deepcopy(self.review)
            mutation(candidate)
            with self.assertRaises(ValueError):
                compile_registry(candidate, self.features)

    def test_holes_boundaries_components(self):
        f = self.features[0]
        hole = [[1.4, .4], [1.6, .4], [1.6, .6], [1.4, .6], [1.4, .4]]
        f["geometry"] = dict(type="MultiPolygon", coordinates=[[square(1), hole], [square(8)]])
        for point in ([1.5, .5], [1, 0], [1.6, .5], [3, 2]):
            self.review["links"][0]["anchor"] = f["properties"]["anchor"] = point
            with self.assertRaisesRegex(ValueError, "interior"):
                self.output()
        self.review["links"][0]["anchor"] = f["properties"]["anchor"] = [8.5, .5]
        self.assertEqual(json.loads(self.output()[1]["verified.geojson"])["features"][0]["geometry"], f["geometry"])

    def test_duplicates_and_overlap(self):
        for i, x in [(0, 1), (5, 4)]:
            copy = feature(i)
            copy["geometry"]["coordinates"] = [square(x)[::-1]]
            copy["properties"]["anchor"] = [x+.5, .5]
            self.features.append(copy)
        manifest = json.loads(self.output()[1]["manifest.json"])
        self.assertEqual([o["duplicateOf"] for o in manifest["omissions"]], ["overture:1", "overture:4"])
        self.features[1]["geometry"]["coordinates"] = [square(1)]
        with self.assertRaisesRegex(ValueError, "Competing"):
            self.output()
        self.features[1] = feature(2)
        self.features[3]["geometry"]["coordinates"] = [square(3.75)]
        with self.assertRaisesRegex(ValueError, "overlap"):
            self.output()

    def test_unavailable_retired_and_continuity(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            publish(root, *self.output())
            self.review["links"].pop()
            b = self.review["buildings"][1]
            b.update(decision="unavailable", reason="Lost link")
            second = self.output()
            publish(root, *second)
            registry = json.loads(second[1]["registry.json"])
            self.assertIsNone(registry["buildings"][1]["anchor"])
            self.assertEqual(registry["buildings"][1]["parts"], [])
            self.assertIn(identity(2), registry["aliasIndex"]["a and b"])
            b.update(status="retired", decision="retire", reason="Merged", aliases=[], successor=identity(1))
            retired = self.output()
            publish(root, *retired)
            self.assertNotIn(identity(2), encode(json.loads(retired[1]["registry.json"])["aliasIndex"]).decode())
            with self.assertRaisesRegex(ValueError, "Reserved"):
                publish(root, *second)
            self.review["buildings"].pop()
            with self.assertRaisesRegex(ValueError, "Dropped"):
                publish(root, *self.output())

    def test_failed_candidate_and_restore(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            first = self.output()
            publish(root, *first)
            self.review["links"][1]["canonicalId"] = identity(2)
            with self.assertRaisesRegex(ValueError, "reassignment"):
                publish(root, *self.output())
            self.review["links"][1]["correction"] = dict(snapshotId=first[0], reason="Reviewed", **{"from": identity(1)})
            second = self.output()
            bad = dict(second[1], **{"verified.geojson": first[1]["verified.geojson"]})
            with self.assertRaisesRegex(ValueError, "digest"):
                publish(root, second[0], bad)
            self.assertEqual((root / "current").read_text().strip(), first[0])
            publish(root, *second)
            for snapshot, parts in [(second[0], 1), (first[0], 2)]:
                (root / "current").write_text(snapshot)
                folder = root / "snapshots" / (root / "current").read_text()
                self.assertEqual(len(validate(folder, snapshot)["buildings"][0]["parts"]), parts)
                features = json.loads((folder / "verified.geojson").read_bytes())["features"]
                self.assertEqual(sum(f["properties"]["canonicalId"] == identity(1) for f in features), parts)
