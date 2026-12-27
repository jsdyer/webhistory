import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from localities import ROOT,locality,places


class Localities(unittest.TestCase):
    def test_optional_initial_and_real_place_name(self):
        self.assertEqual(locality(ROOT+'Ontario/Localities/B/Brantford/Business'),
                         ('Ontario','B/Brantford'))
        self.assertEqual(locality(ROOT+'Yukon/Localities/Whitehorse/Business'),
                         ('Yukon','Whitehorse'))
        for path in ('Ontario/Localities/B','Ontario/Localities','Yukon/Regions', 'Localities'):
            self.assertIsNone(locality(ROOT+path))

    def test_count_host_once_across_topics_for_this_place_only(self):
        rows,regions=places([
            '>'+ROOT+'Ontario/Localities/Z/Zed','x.ca','z.com',
            '>'+ROOT+'Ontario/Localities/Z/Zed/News','x.ca','y.org',
            '>'+ROOT+'Ontario/Localities/Z/Zero',
            '>'+ROOT+'Yukon/Localities/Sample/Travel','x.ca',
            '>'+ROOT+'Yukon/Localities','parentonly.ca',
            '>Elsewhere','ignored.org'])
        self.assertEqual(rows,[['Ontario','Z/Zed',4,2,1,3,1,1,'x.ca',2],
                               ['Yukon','Sample',1,1,0,1,1,0]])
        self.assertEqual(regions['Yukon'],['x.ca','parentonly.ca'])
