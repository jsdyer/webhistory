import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from game_years import years


class GameYearsTests(unittest.TestCase):
    def test_observed_lead_change_and_bases(self):
        def read(path):
            return json.loads((ROOT / path).read_text())

        index = years(read("merged/pluginera/web/data/catalogue.json"),
                      read("web/data.json")["metrics"]["bytesTotal"],
                      read("merged/browserwars/web/data/compat.json"))
        self.assertEqual(index["games"][2017], {"Flash": 1531, "HTML5": 1375})
        self.assertEqual(index["games"][2018], {"Flash": 1091, "HTML5": 1573})
        self.assertEqual(index["pages"]["2018"], {"date": "2018-12-15", "kb": 1847.98})
        self.assertNotIn("2004", index["pages"])
        self.assertEqual(index["browserFirst"], "1995-08")

    def test_skip_undated_theatre_and_incomplete_desktop_samples(self):
        games = {"libraries": ["theatre", "arcade"], "editions": [
            {"date": "1999-01-01", "platforms": [], "rows": []},
            {"date": "2001-12-29", "platforms": ["HTML5", "Flash"],
             "rows": [[0, 0, 1, 2001, 11], [1, 1, 2, None, 8],
                      [1, 1, 0, 2001, 5], [1, 1, 1, 2001, 7]]}]}
        weights = {"fields": ["p50"], "rows": {
            "2001-09-01": [[102], [88]], "2001-11-01": [None, [90]]}}
        browsers = {"edition": "2001-02-28", "browsers": {
            "test": {"versions": [["1", "2000-01-01", 0]]}}}
        index = years(games, weights, browsers)
        self.assertEqual(index["games"], {2001: {"Flash": 12, "HTML5": 0}})
        self.assertEqual(index["pages"]["2001"]["kb"], 102)
        self.assertEqual(index["browserLast"], "2001-02")
