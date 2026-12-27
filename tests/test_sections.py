"""Run section checks through the main Pages test job, using each module's own imports."""
from pathlib import Path
import subprocess
import sys
import unittest

MERGED = Path(__file__).resolve().parents[1] / "merged"


class SectionTests(unittest.TestCase):
    def test_section_suites(self):
        for name in ("mailhistory", "directorydays"):
            section = MERGED / name
            with self.subTest(section=name):
                files = sorted((section / "tests").glob("*.test.mjs"))
                self.assertTrue(files)
                subprocess.run(["node", "--test", *files], cwd=section, check=True)
                subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"],
                               cwd=section, check=True)
