import unittest

from normalize import encode, height_fields, normalize, polygon_shape


BOUNDS = (-83.04, 39.99, -83.005, 40.02)
FOCUS = (-83.03, 39.995, -83.01, 40.01)
RING = [[-83.020, 40.001], [-83.019, 40.001], [-83.019, 40.002], [-83.020, 40.002], [-83.020, 40.001]]
POLYGON = {"type": "Polygon", "coordinates": [RING]}


def feature(source_id, geometry=POLYGON, **properties):
    return {"type": "Feature", "id": source_id, "geometry": geometry, "properties": properties}


def run(*features):
    return normalize({"type": "FeatureCollection", "features": list(features)}, "fixture", BOUNDS, FOCUS)


class NormalizationTest(unittest.TestCase):
    def test_source_and_local_identity(self):
        result, _ = run(feature("source-id", names={"primary": " Library "}, version=3,
                                sources=[{"dataset": "fixture", "record_id": "upstream"}]))
        building = result["features"][0]
        self.assertEqual(building["id"], "overture:source-id")
        self.assertIsNone(building["properties"]["canonicalId"])
        self.assertEqual(building["properties"]["source"]["id"], "source-id")
        self.assertEqual(building["properties"]["source"]["version"], 3)
        self.assertEqual(building["properties"]["source"]["contributors"][0]["record_id"], "upstream")
        self.assertEqual(building["properties"]["name"], "Library")

    def test_valid_positive_source_height_outranks_floors(self):
        self.assertEqual(height_fields({"height": 12.5, "num_floors": 4}), (12.5, 4, 12.5, "source"))

    def test_floor_estimate_and_unknown_source_height(self):
        self.assertEqual(height_fields({"height": -5, "num_floors": 3}), (None, 3, 10.5, "floors_estimate"))
        self.assertEqual(height_fields({"height": float("inf"), "num_floors": True}),
                         (None, None, 7.0, "default_estimate"))

    def test_reversed_latitude_longitude_misses_acquisition(self):
        reversed_coordinates = {"type": "Polygon", "coordinates": [[point[::-1] for point in RING]]}
        result, report = run(feature("reversed", reversed_coordinates))
        self.assertEqual(result["features"], [])
        self.assertEqual(report["excluded"], {"outsideAcquisitionBounds": 1})

    def test_excludes_open_ring_and_self_intersection(self):
        with self.assertRaisesRegex(ValueError, "linear ring"):
            polygon_shape({"type": "Polygon", "coordinates": [RING[:-1]]})
        bow_tie = [RING[0], RING[2], RING[1], RING[3], RING[0]]
        with self.assertRaisesRegex(ValueError, "Self-intersection"):
            polygon_shape({"type": "Polygon", "coordinates": [bow_tie]})

    def test_keeps_multipolygon_holes_and_filters_underground(self):
        second_ring = [[x + 0.002, y] for x, y in RING]
        hole = [[-83.0198, 40.0012], [-83.0192, 40.0012], [-83.0192, 40.0018],
                [-83.0198, 40.0018], [-83.0198, 40.0012]]
        multi = {"type": "MultiPolygon", "coordinates": [[RING, hole], [second_ring]]}
        result, report = run(feature("multi", multi), feature("underground", is_underground=True))
        self.assertEqual(result["features"][0]["geometry"]["type"], "MultiPolygon")
        self.assertEqual(len(result["features"][0]["geometry"]["coordinates"][0]), 2)
        self.assertEqual(report["excluded"], {"entirelyUnderground": 1})

    def test_deterministic_order_and_overlap_accounting(self):
        a = feature("a", height=12)
        b = feature("b", num_floors=2)
        duplicate = feature("duplicate")
        result, report = run(b, a, duplicate, duplicate)
        self.assertEqual(encode(result), encode(run(duplicate, a, b, duplicate)[0]))
        self.assertEqual(report["exactOverlapSourceIds"], [["a", "b"]])
        self.assertEqual(report["excluded"], {"duplicateSourceId": 2})
        self.assertEqual(report["attributePercentages"], {"sourceHeight": 50.0, "floorCount": 50.0, "sourceName": 0.0})
