import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from catalogue import shard,branch,suffix
from extract import cleanhost
class Directory(unittest.TestCase):
    def test_paths(self):
        self.assertEqual(cleanhost('http://WWW.Example.ORG./one?q=123'),'example.org')
        self.assertEqual(cleanhost('https://a.example.org'),'a.example.org')
        for bad in ('ftp://example.net','http://a@b.ca','http://127.0.0.1/'):
            self.assertIsNone(cleanhost(bad))
        self.assertEqual(branch('Regional/North_America/Canada/Nova_Scotia/Localities/H/Halifax/Life'),'Regional/North_America/Canada/Nova_Scotia/Localities/Halifax')
        self.assertEqual(branch('Arts/Music/Radio/A'),'Arts/Music/Radio')
        self.assertEqual(suffix('example.ca'),3)
