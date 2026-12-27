from copy import deepcopy
import json
from pathlib import Path
import unittest
from scripts.import_compat import extract, SETTINGS, TARGET, transform


class ImportTest(unittest.TestCase):
    def setUp(self):
        self.cfg = dict(browsers=["beta"], features={"opacity": ["Fade", "0.5", "A sample"]},
                        version="2", examples=[["Round", "beta-1", "beta-2", "opacity", True]])
        self.source = {
            "__meta": {"version": "2", "timestamp": "2020-03-12T00:00:00.000Z"},
            "browsers": {"beta": {"name": "Beta", "releases": {
                "2": dict(status="current", index=1, release_date="2020-01-20"),
                "1": dict(status="retired", index=0, release_date="2019-01-01"),
                "3": dict(status="planned", index=2),
            }}},
            "css": {"properties": {"opacity": {"__compat": {"support": {"beta": dict(version_added="1")}}}}},
        }

    def test_release_order_and_future(self):
        releases = transform(self.source, self.cfg)["browsers"]["beta"]["versions"]
        self.assertEqual([a[0] for a in releases], ["1", "2"])

    def test_reject_invalid_archive(self):
        with self.assertRaisesRegex(ValueError, "integrity"):
            extract(b"not the real data", json.loads(SETTINGS.read_text()))

    def test_unsupported_patterns_require_review(self):
        for entry in (dict(version_added="≤1"), dict(version_added="1", partial_implementation=True),
                      dict(version_added="1", version_removed="9"), dict(version_added="1", flags=[{}])):
            source = deepcopy(self.source)
            source["css"]["properties"]["opacity"]["__compat"]["support"]["beta"] = entry
            with self.assertRaises(ValueError):
                transform(source, self.cfg)

    def test_checked_in_edition_matches_selection(self):
        cfg, output = [json.loads(p.read_text()) for p in (SETTINGS, TARGET)]
        self.assertEqual(output["version"], cfg["version"])
        self.assertEqual(list(output["browsers"]), cfg["browsers"])
        self.assertEqual(list(output["features"]), list(cfg["features"]))
        self.assertEqual(output["examples"], cfg["examples"])
        for key, feature in output["features"].items():
            self.assertEqual([feature["label"], feature["value"], feature["note"]], cfg["features"][key])
            self.assertEqual(set(feature["support"]), set(cfg["browsers"]))
