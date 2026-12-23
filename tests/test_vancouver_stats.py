"""Generated WARC examples only. No archived URLs or content in test inputs."""
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from scripts import vancouver_stats as vs

ROOT = Path(__file__).resolve().parents[1]


def record(key, kind, block=b'', extra=b''):
    header = (f'WARC/1.0\r\nWARC-Type: {kind}\r\nWARC-Record-ID: <urn:uuid:private-{key}>\r\n'
              'WARC-Date: 2019-01-03T01:30:00Z\r\n'
              'WARC-Target-URI: https://example.invalid/private-target\r\n'
              f'Content-Length: {len(block)}\r\n').encode()
    return gzip.compress(header+extra+b'\r\n'+block+b'\r\n\r\n')


def revisit(key, target, when):
    ref = f'WARC-Refers-To: <urn:uuid:private-{target}>\r\n' if target else ''
    if when:
        ref += f'WARC-Refers-To-Date: {when}\r\n'
    return record(key, 'revisit', extra=ref.encode())


class VancouverStats(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.a = self.path(1)
        self.b = self.path(2)
        self.a.write_bytes(record('a','warcinfo')+
                           revisit('r1','x','2017-04-20T01:30:00Z')+
                           revisit('r2','other','2018-12-31T23:30:00-02:00')+
                           revisit('r3',None,None)+revisit('r4','a','bad'))
        body = (b'HTTP/1.1 200 OK\r\nContent-type: image/png; abc=xyz\r\n'
                b'Set-Cookie: secret\r\n\r\nWARC/1.0\r\n'+b'x'*500000)
        self.b.write_bytes(record('b','warcinfo')+record('x','response',body)+
                           record('y','response',b'HTTP/1.1 404 Missing\r\n\r\nContent-Type: text/html\r\n')+
                           record('z','private-kind',b'private-body'))
        self.size = self.a.stat().st_size + self.b.stat().st_size

    def path(self, seed, segment=0, stamp='20190103013000000'):
        return self.root / f'ARCHIVEIT-8849-ONE_TIME-JOB725731-SEED{seed}-{stamp}-{segment:05}-h3.warc.gz'

    def run_cli(self, *args):
        return subprocess.run([sys.executable,'-I',str(ROOT/'scripts/vancouver_stats.py'),str(self.root),
                               '--files','2','--bytes',str(self.size),*args],
                               capture_output=True, text=True)

    def test_multiple_seeds_and_private_output(self):
        manifest = self.root/'SHA256SUMS.txt'
        manifest.write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+
                                    '  raw/January 2019/'+p.name+'\n' for p in (self.a,self.b)))
        result = self.run_cli('--checksums',str(manifest))
        self.assertEqual(result.returncode,0,result.stderr)
        summary = json.loads(result.stdout)
        for token in ('private','secret','example.invalid','ARCHIVEIT','SEED','sha256',str(self.root)):
            self.assertNotIn(token,result.stdout+result.stderr)
        self.assertTrue(summary['checksumsVerified'])
        self.assertEqual(summary['totalRecords'],9)
        self.assertEqual(summary['distinctHttpTargets'],1)
        self.assertEqual(summary['seedGroups'],2)
        self.assertEqual(summary['revisitIDs']['matches'],
                         {'otherFile':1,'idNotInSet':1,'sameFile':1,'noRefersToID':1})
        self.assertEqual(summary['revisitIDs']['filePairs'],{'1':{'2':1,'1':1}})
        self.assertEqual(summary['responseFormats'],{'image':1,'unknown':1})
        self.assertEqual(summary['responseStatus'],{'200':1,'404':1})
        self.assertEqual(summary['recordTypes']['other'],1)
        self.assertEqual(summary['revisitDates'],{'2017-04-20':1,'2019-01-01':1})
        self.assertEqual(summary['undatedRevisits'],{'invalid':1,'missing':1})
        self.assertEqual(summary['responsesAndRevisitsByHourUTC'],{'2019-01-03T01':6})
        self.assertEqual(summary['revisitAgeDays'],{'366+':1,'1-7':1})
        manifest.write_text('0'*64+'  '+self.a.name+'\n')
        bad = self.run_cli('--checksums',str(manifest))
        self.assertNotEqual(bad.returncode,0)
        self.assertEqual(bad.stdout,'')

    def test_reject_duplicate_gap_missing_wrong_size(self):
        for n,size in ((3,self.size),(2,self.size-1)):
            with self.assertRaises(ValueError):
                vs.inventory(self.root,n,size)
        self.b.rename(self.path(1,stamp='20190103013001000'))
        with self.assertRaisesRegex(ValueError,'Duplicate segment'):
            vs.inventory(self.root,2,self.size)
        self.path(1,stamp='20190103013001000').rename(self.path(1,2))
        with self.assertRaisesRegex(ValueError,'gap'):
            vs.inventory(self.root,2,self.size)

    def test_duplicate_payload_and_ambiguous_links(self):
        self.b.write_bytes(self.a.read_bytes())
        self.size = 2*self.a.stat().st_size
        result = self.run_cli()
        self.assertNotEqual(result.returncode,0)
        self.assertIn('Duplicate WARC',result.stderr)
        self.assertEqual(result.stdout,'')
        self.b.write_bytes(record('b','warcinfo')+record('x','metadata')+record('x','response'))
        self.size = self.a.stat().st_size+self.b.stat().st_size
        audit = json.loads(self.run_cli().stdout)['revisitIDs']
        self.assertEqual(audit['matches']['ambiguousID'],1)
        self.assertEqual(audit['duplicateRecordIDs'],1)

    def test_no_output_on_short_block_bad_crc_or_early_end(self):
        good = self.b.read_bytes()
        for broken in (good[:-4],good[:-8]+bytes([good[-8]^1])+good[-7:],
                       gzip.compress(gzip.decompress(good)[:-7])):
            self.b.write_bytes(broken)
            self.size = self.a.stat().st_size+len(broken)
            res = self.run_cli()
            self.assertNotEqual(res.returncode,0)
            self.assertIn('STOP',res.stderr)
            self.assertEqual(res.stdout,'')

    def test_overlap_is_separate_from_id_links(self):
        refs = vs.References()
        for kind, number, digest in [('revisit',1,b'one'),('revisit',2,b'one'),
                                     ('revisit',2,b'two'),('revisit',2,None),
                                     ('response',2,b'one'),('response',3,b'one')]:
            refs.add({b'warc-payload-digest':digest},kind,number)
        self.assertEqual(refs.overlap(),dict(noDigest=1,noMatchingResponse=1,
                                               sameFileIncludingBoth=1,otherFilesOnly=1))
        self.assertEqual(refs.finish()['matches'], {'noRefersToID':4})

    def test_baseline_and_utc_validation(self):
        example = json.loads((ROOT/'web/vancouver.json').read_text())
        self.assertEqual(vs.EXAMPLE_DATES,example['revisitDates'])
        self.assertEqual(vs.EXAMPLE_TYPES,example['recordTypes'])
        self.assertIsNone(vs.utc(b'2019-02-29T11:00:00Z'))
        self.assertEqual(vs.age_group(-1),'laterDate')
        self.assertEqual(vs.age_group(0),'sameDay')
        self.assertEqual(vs.age_group(31),'31-90')
