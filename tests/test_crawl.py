"""Conservation checks and the public field allowlist for the 2019 Vancouver crawl."""
from collections import Counter
from datetime import date, datetime, timedelta
import json
from pathlib import Path
import unittest

WEB = Path(__file__).resolve().parents[1] / 'web'
TYPES = {'request', 'response', 'metadata', 'revisit', 'warcinfo'}
FORMATS = {'css', 'font', 'html', 'image', 'javascript', 'other', 'pdf', 'text', 'unknown', 'video'}


def unique_fields(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError('Duplicate JSON field')
    return result


class VancouverCrawl(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((WEB / 'vancouver-crawl.json').read_text(), object_pairs_hook=unique_fields)
        cls.files = cls.data['files']
        cls.totals = cls.data['recordTypes']

    def test_aggregate_fields_only(self):
        d = self.data
        self.assertEqual(set(d), {
            'schema', 'collection', 'job', 'checksumsVerified', 'seedGroups', 'fileCount',
            'compressedBytes', 'files', 'publishedExampleMatches', 'totalRecords', 'recordTypes',
            'recordsByDayUTC', 'recordsWithoutValidDate', 'truncatedRecords', 'distinctHttpTargets',
            'responseBlockBytesByFormat', 'responseFormats', 'responseStatus',
            'responsesAndRevisitsByHourUTC', 'responsesAndRevisitsByScheme', 'responsesAndRevisitsWithoutHour',
            'revisitAgeDays', 'revisitDates', 'undatedRevisits', 'revisitIDs', 'revisitResponseDigestOverlap'
        })

        def check_counts(value):
            if isinstance(value, dict):
                for nested in value.values():
                    check_counts(nested)
            elif isinstance(value, list):
                for nested in value:
                    check_counts(nested)
            else:
                self.assertIs(type(value), int)
                self.assertGreaterEqual(value, 0)

        self.assertIs(d['checksumsVerified'], True)
        check_counts({k: v for k, v in d.items() if k != 'checksumsVerified'})
        self.assertEqual((d['schema'], d['collection'], d['job']), (1, 8849, 725731))
        self.assertEqual(set(self.totals), TYPES)
        self.assertEqual(d['truncatedRecords'], 35756)
        self.assertLessEqual(d['truncatedRecords'], d['totalRecords'])

    def test_files_groups_and_segment_numbering(self):
        d = self.data
        self.assertEqual(d['fileCount'], len(self.files))
        self.assertEqual([f['file'] for f in self.files], list(range(1, 16)))
        self.assertEqual(sum(f['compressedBytes'] for f in self.files), d['compressedBytes'])
        self.assertEqual(d['compressedBytes'], 7128315372)
        self.assertEqual(d['seedGroups'], 6)
        self.assertEqual(Counter(f['group'] for f in self.files), {1: 4, 2: 2, 3: 1, 4: 1, 5: 4, 6: 3})
        per_group = Counter()
        totals = Counter()
        for f in self.files:
            self.assertEqual(set(f), {'file', 'group', 'segment', 'compressedBytes', 'recordTypes',
                                      'datedRevisits', 'pre2019'})
            self.assertEqual(f['segment'], per_group[f['group']])
            per_group[f['group']] += 1
            self.assertGreater(f['compressedBytes'], 0)
            self.assertEqual(set(f['recordTypes']), TYPES)
            self.assertEqual(f['recordTypes']['warcinfo'], 1)
            self.assertEqual(f['datedRevisits'], f['recordTypes']['revisit'])
            self.assertLessEqual(f['pre2019'], f['datedRevisits'])
            totals.update(f['recordTypes'])
        self.assertEqual(totals, self.totals)
        self.assertEqual(totals.total(), d['totalRecords'])
        self.assertEqual(totals.total(), 160426)
        self.assertEqual([sum(f['recordTypes'].values()) for f in self.files], [
            15029, 34360, 57768, 14547, 2045, 310, 502, 4458, 5606, 1717, 1175, 718, 13670, 3177, 5344
        ])

    def test_original_example_is_preserved(self):
        d = self.data
        example = json.loads((WEB / 'vancouver.json').read_text())
        self.assertEqual((example['collection'], example['job']), (d['collection'], d['job']))
        self.assertEqual(d['publishedExampleMatches'], [1])
        f = self.files[0]
        self.assertEqual(f['segment'], example['segment'])
        self.assertEqual(f['recordTypes'], example['recordTypes'])
        self.assertEqual(f['datedRevisits'], sum(example['revisitDates'].values()))
        self.assertEqual(f['pre2019'], sum(n for day, n in example['revisitDates'].items() if day < '2019-01-01'))
        for day, count in example['revisitDates'].items():
            self.assertGreaterEqual(d['revisitDates'][day], count)

    def test_times_and_denominators(self):
        d = self.data
        all_days = d['recordsByDayUTC']
        self.assertEqual(set(all_days), {'2019-01-02', '2019-01-03', '2019-01-04', '2019-01-05'})
        self.assertEqual(sum(all_days.values()) + d['recordsWithoutValidDate'], d['totalRecords'])
        hours = d['responsesAndRevisitsByHourUTC']
        start = datetime(2019, 1, 2, 20)
        self.assertEqual(set(hours), {(start + timedelta(hours=i)).isoformat(timespec='hours') for i in range(73)})
        hourly_days = Counter()
        for hour, count in hours.items():
            hourly_days[hour[:10]] += count
        self.assertEqual(hourly_days, {'2019-01-02': 7269, '2019-01-03': 8017, '2019-01-04': 607, '2019-01-05': 38114})
        for day, n in hourly_days.items():
            self.assertLessEqual(n, all_days[day])
        captures = self.totals['response'] + self.totals['revisit']
        self.assertEqual(captures, 54007)
        self.assertEqual(sum(hours.values()) + d['responsesAndRevisitsWithoutHour'], captures)
        self.assertEqual(max(hours.items(), key=lambda x: x[1]), ('2019-01-05T01', 6021))

    def test_response_and_target_denominators(self):
        d = self.data
        scheme = d['responsesAndRevisitsByScheme']
        self.assertEqual(set(scheme), {'http', 'https', 'otherOrMissing'})
        self.assertEqual(sum(scheme.values()), self.totals['response'] + self.totals['revisit'])
        self.assertEqual(d['distinctHttpTargets'], 53041)
        self.assertLessEqual(d['distinctHttpTargets'], scheme['http'] + scheme['https'])
        for status in d['responseStatus']:
            self.assertRegex(status, r'^(?:[1-5][0-9]{2}|unknown)$')
        self.assertEqual(sum(d['responseStatus'].values()), self.totals['response'])
        self.assertEqual(set(d['responseFormats']), FORMATS)
        self.assertEqual(set(d['responseBlockBytesByFormat']), FORMATS)
        self.assertEqual(sum(d['responseFormats'].values()), self.totals['response'])
        self.assertEqual(sum(d['responseBlockBytesByFormat'].values()), 8462451481)
        self.assertEqual(d['responseFormats']['pdf'], 4030)
        self.assertEqual(d['responseBlockBytesByFormat']['pdf'], 6125377747)

    def test_revisit_dates_and_age(self):
        d = self.data
        years = Counter()
        for day, n in d['revisitDates'].items():
            self.assertEqual(date.fromisoformat(day).isoformat(), day)
            years[day[:4]] += n
        self.assertEqual(len(d['revisitDates']), 17)
        self.assertEqual(years, {'2017': 20082, '2018': 10334, '2019': 5338})
        self.assertEqual(d['undatedRevisits'], {})
        self.assertEqual(years.total(), self.totals['revisit'])
        self.assertEqual(years['2017'] + years['2018'], sum(f['pre2019'] for f in self.files))
        ages = d['revisitAgeDays']
        self.assertEqual(set(ages), {'sameDay', '1-7', '31-90', '91-365', '366+'})
        self.assertEqual(sum(ages.values()), years.total())

    def test_direct_links_and_digest_overlap_are_separate(self):
        d = self.data
        ids = d['revisitIDs']
        self.assertEqual(set(ids), {'matches', 'filePairs', 'recordsWithoutID', 'duplicateRecordIDs'})
        self.assertEqual(ids['duplicateRecordIDs'] + ids['recordsWithoutID'], 0)
        self.assertEqual(set(ids['matches']), {'noRefersToID', 'idNotInSet', 'sameFile', 'otherFile'})
        self.assertEqual(sum(ids['matches'].values()), self.totals['revisit'])
        files = {str(f['file']): f for f in self.files}
        matches = Counter()
        cross_group = 0
        for source, targets in ids['filePairs'].items():
            self.assertIn(source, files)
            self.assertLessEqual(sum(targets.values()), files[source]['recordTypes']['revisit'])
            for target, n in targets.items():
                self.assertIn(target, files)
                self.assertGreater(n, 0)
                matches['sameFile' if source == target else 'otherFile'] += n
                if files[source]['group'] != files[target]['group']:
                    cross_group += n
        self.assertEqual(cross_group, 67)
        self.assertEqual(matches, {'sameFile': 2606, 'otherFile': 2732})
        for name, count in matches.items():
            self.assertEqual(count, ids['matches'][name])
        overlap = d['revisitResponseDigestOverlap']
        self.assertEqual(set(overlap), {'sameFileIncludingBoth', 'otherFilesOnly', 'noMatchingResponse'})
        self.assertEqual(sum(overlap.values()), self.totals['revisit'])
