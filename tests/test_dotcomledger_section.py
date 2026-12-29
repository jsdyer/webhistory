"""Guard the published subpath, source tree and counter against host-only builds."""
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SectionTests(unittest.TestCase):
    def test_section(self):
        source = ROOT / "merged/dotcomledger"
        tests = sorted((source / "tests").glob("*.test.mjs"))
        self.assertTrue(tests)
        subprocess.run(["node", "--test", *tests], cwd=source, check=True)
        subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "tests"],
                       cwd=source, check=True)
        subprocess.run([sys.executable, "scripts/build.py"], cwd=ROOT, check=True)
        public = ROOT / "dist/dotcomledger"
        page = (public / "index.html").read_text()
        self.assertIn('href="https://coolcode.ca/webhistory/dotcomledger/"', page)
        self.assertIn("github.com/jsdyer/webhistory/tree/main/merged/dotcomledger", page)
        self.assertEqual(page.count("/assets/tool-metrics.js"), 1)
        self.assertIn('data-tool-id="dotcomledger"', page)
        self.assertIn('href="/webhistory/"', page)
        self.assertNotIn("merged/dotcomledger/tree/main/", page)
        home = (ROOT / "dist/index.html").read_text()
        self.assertIn('href="/webhistory/dotcomledger/#company=amazon&amp;vs=ebay&amp;year=2000&amp;metric=net"', home)
        for asset in (source / "web").rglob("*"):
            if asset.is_file() and asset.suffix != ".html":
                self.assertEqual((public / asset.relative_to(source / "web")).read_bytes(),
                                 asset.read_bytes(), asset.name)
