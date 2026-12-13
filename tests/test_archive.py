import unittest
import json
from pathlib import Path
from scripts.import_reports import rows, REPORTS


class Archive(unittest.TestCase):
    def test_offline(self):
        data=json.loads((Path(__file__).resolve().parents[1]/'web/data.json').read_text())
        self.assertEqual(set(data['metrics']), {row[0] for table in REPORTS.values() for row in table})
        for k,series in data['metrics'].items():
            self.assertEqual(series['source'],'https://cdn.httparchive.org/reports/'+k+'.json')
            self.assertEqual(max(series['rows']), '2025-11-01' if k=='fontDisplay' else data['cutoff'])
            for row in series['rows'].values():
                self.assertEqual(len(row),2)
                for result in row:
                    if result is not None:
                        self.assertEqual(len(result),len(series['fields']))
                        self.assertEqual(sorted(result),result)
                        self.assertGreaterEqual(min(result),0)

    def test_validation(self):
        r={'date':'2020_01_01','client':'desktop','percent':0}
        self.assertEqual(rows([r],['percent']),{'2020-01-01':[[0],None]})
        for invalid in [[r,r],[dict(r,percent=101)],[dict(r,percent=-2)],[dict(r,client='other')]]:
            with self.assertRaises(ValueError):
                rows(invalid,['percent'])

