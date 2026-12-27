import sqlite3
import unittest
from scripts.import_flashpoint import extract,year_of,OTHER,MISSING


class Extract(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('create table game (id, library, platformName, publisher, releaseDate, title)')
        self.db.executemany('insert into game values (?,?,?,?,?,?)',[
            ('1','arcade','Flash','X','2003-04','Example'),
            ('2','arcade','New engine','X; Y','','Unknown'),
            ('3','theatre','Flash','','03-2009','Unknown'),
            ('4','arcade','Flash','X','2003','Another'),
        ])
        self.spec=dict(date='2024-09-10',url='https://example.org',expected=dict(arcade=3,theatre=1))

    def test_dates(self):
        for value in ['2008','2008-02','2008-02-10']:
            self.assertEqual(year_of(value,2026),2008)
        for value in ['08-2007','0000','2027','1.02',None,'', '2008?']:
            self.assertEqual(year_of(value,2026),0)

    def test_data_reduction(self):
        edition=extract(self.db,self.spec,{'X'},{'1':'Example'})
        self.assertEqual(edition['platforms'],['Flash','New engine'])
        self.assertEqual(edition['publishers'],['X',OTHER,MISSING])
        self.assertEqual(edition['examples'],[[2003,'Example','Flash','X','1','arcade']])
        self.assertEqual(edition['unusual'],{'theatre':1})
        self.assertCountEqual(edition['rows'],[[0,0,0,2003,2],[0,1,1,0,1],[1,0,2,0,1]])

    def test_fail_closed(self):
        self.db.execute("update game set id='1' where id='2'")
        with self.assertRaisesRegex(ValueError,'Duplicate'):
            extract(self.db,self.spec,{}, {})
        self.db.execute("delete from game")
        with self.assertRaisesRegex(ValueError,'totals'):
            extract(self.db,self.spec,{}, {})

class Matching(unittest.TestCase):
    def test_pairs_survive_reorder_and_missing_records(self):
        from scripts.import_flashpoint import transition
        base = {'date':'2024','rows':[[0,0,0,0,1],[0,0,0,1999,1]]}
        later = {'date':'2026','rows':[[0,0,0,1999,2]]}
        pairs = transition({'one':0,'two':1},{'three':0,'one':0},base,later)
        self.assertEqual(pairs['pairs'],[[-1,0,1],[0,0,1],[1,-1,1]])
        with self.assertRaisesRegex(ValueError,'Unreconciled'):
            transition({'one':0},{'one':0},base,later)
