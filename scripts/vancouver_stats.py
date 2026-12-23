#!/usr/bin/env python3
"""Local, aggregate-only audit of the Vancouver January 2019 WARC delivery.

Run with Python 3.10+ and a directory of originals. No network, replay or packages.
Standard output receives one JSON object only after all files have passed checks.
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import zlib

NAME = re.compile(r"ARCHIVEIT-8849-ONE_TIME-JOB725731-SEED(\d+)-(\d{17})-(\d{5})-h3\.warc\.gz")
TYPES = {t.encode(): t for t in "warcinfo request response revisit metadata resource conversion continuation".split()}
TIME = re.compile(rb"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)")
# The published one-file example. Segment numbers restart for each seed.
EXAMPLE_TYPES = {'request': 4959, 'metadata': 4959, 'response': 3652, 'revisit': 1458, 'warcinfo': 1}
EXAMPLE_DATES = {
    '2017-04-20': 506, '2017-04-21': 46, '2017-08-17': 30, '2017-10-19': 16,
    '2017-10-20': 4, '2018-01-08': 28, '2018-01-09': 2, '2018-04-03': 34,
    '2018-04-04': 4, '2018-07-11': 386, '2018-07-12': 10, '2018-10-09': 80,
    '2018-10-10': 14, '2019-01-02': 51, '2019-01-03': 247
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def inventory(folder, expected_files, expected_bytes):
    """Never recurse into other collections or accept a duplicate segment."""
    require(expected_files > 0 and expected_bytes > 0, "Expected positive file count and byte size.")
    paths = {}
    for path in folder.iterdir():
        if not path.name.lower().endswith(('.warc', '.warc.gz')):
            continue
        info = NAME.fullmatch(path.name)
        require(info and path.is_file() and not path.is_symlink(),
                'Unexpected WARC or symlink. Select the original January 2019 directory.')
        key = int(info[1]), int(info[3])
        require(key not in paths, 'Duplicate segment within one seed.')
        paths[key] = path
    require(len(paths) == expected_files, f'Found {len(paths)} WARC files. Expected {expected_files}.')
    size = sum(p.stat().st_size for p in paths.values())
    require(size == expected_bytes, f'Found {size} compressed bytes. Expected {expected_bytes}.')
    for seed, segment in paths:
        require(not segment or (seed, segment-1) in paths, 'Segment numbering has a gap.')
    return [((s, n), paths[s, n]) for s, n in sorted(paths)]


def checksums(path):
    if path is None:
        return {}
    result = {}
    for line in path.read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        require(re.fullmatch(r'[0-9a-fA-F]{64} [ *].+', line), 'Invalid checksum manifest.')
        filename = Path(line[66:]).name
        require(filename not in result, 'Duplicate checksum entry.')
        result[filename] = line[:64].lower()
    require(result, 'Empty checksum manifest.')
    return result


class DigestReader:
    """Verify the original compressed bytes while streaming, without rereading them."""
    def __init__(self, raw):
        self.raw = raw
        self.digest = sha256()

    def read(self, n=-1):
        data = self.raw.read(n)
        self.digest.update(data)
        return data


def records(stream):
    """Read WARC framing by length. Retain at most 64 KiB for HTTP classification."""
    while True:
        start = stream.readline(64)
        if not start:
            return
        if start in (b'\r\n', b'\n'):
            continue
        require(start.strip() in (b'WARC/1.0', b'WARC/1.1', b'WARC/0.18'), 'Unexpected WARC version or boundary.')
        headers = {}
        budget = 1024 * 1024
        key = None
        while True:
            line = stream.readline(budget+1)
            budget -= len(line)
            require(budget >= 0 and line.endswith(b'\n'), 'Invalid or incomplete WARC header.')
            if line in (b'\r\n', b'\n'):
                break
            if line[:1] in (b' ', b'\t') and key:
                headers[key] += b' ' + line.strip()
                continue
            name, sep, value = line.partition(b':')
            require(sep and name, 'Malformed WARC field.')
            key = name.strip().lower()
            if key in (b'content-length', b'warc-type', b'warc-record-id'):
                require(key not in headers, 'Duplicate structural header.')
            headers[key] = value.strip()
        size = headers.get(b'content-length', b'')
        require(size.isdigit() and len(size) <= 18 and headers.get(b'warc-type'), 'Missing type or invalid block length.')
        length = int(size)
        prefix = stream.read(min(length, 65536)) if headers[b'warc-type'].lower() == b'response' else b''
        remaining = length - len(prefix)
        while remaining:
            data = stream.read(min(remaining, 256 * 1024))
            require(data, 'WARC block ended early.')
            remaining -= len(data)
        for _ in range(2):
            require(stream.readline(4) in (b'\r\n', b'\n'), 'Incomplete record terminator.')
        yield headers, length, prefix


def utc(raw):
    if not raw or not TIME.fullmatch(raw):
        return None
    try:
        return datetime.fromisoformat(raw.decode().replace('Z', '+00:00')).astimezone(timezone.utc)
    except (ValueError, OverflowError):
        return None


def response_info(prefix):
    """Only fixed categories and three-digit HTTP statuses can reach the report."""
    match = re.match(rb'HTTP/\d+(?:\.\d+)?[ \t]+([1-5]\d\d)\b', prefix)
    if not match:
        return 'unknown', 'unknown'
    status = match[1].decode()
    head = re.split(rb'\r?\n\r?\n', prefix, maxsplit=1)
    if len(head) < 2:
        return status, 'unknown'
    match = re.search(rb'(?im)^content-type:[ \t]*([^;\s]+)', head[0])
    if not match:
        return status, 'unknown'
    mime = match[1].lower()
    if mime in (b'text/html', b'application/xhtml+xml'):
        return status, 'html'
    if mime in (b'application/javascript', b'text/javascript', b'application/x-javascript'):
        return status, 'javascript'
    if mime in (b'text/css', b'application/pdf'):
        return status, 'css' if mime == b'text/css' else 'pdf'
    for group in ('image', 'audio', 'video', 'font', 'text'):
        if mime.startswith(group.encode()+b'/'):
            return status, group
    return status, 'other'


def token(raw):
    return sha256(raw).digest() if raw else None


class References:
    """Match only explicit record IDs. No URI, digest or date inference."""
    def __init__(self):
        self.index = {}
        self.pointers = Counter()
        self.duplicates = 0
        self.no_id = 0
        self.response_files = defaultdict(int)
        self.revisit_digests = Counter()

    def add(self, headers, kind, number):
        key = token(headers.get(b'warc-record-id'))
        if key is None:
            self.no_id += 1
        elif key in self.index:
            self.duplicates += 1
            self.index[key] = -1
        else:
            self.index[key] = number
        # A separate measure of content overlap, independent of record ID matches.
        if kind in ('response', 'revisit'):
            digest = token(headers.get(b'warc-payload-digest'))
            if kind == 'response' and digest:
                self.response_files[digest] |= 1 << number
            elif kind == 'revisit':
                self.revisit_digests[number, digest] += 1
        if kind == 'revisit':
            self.pointers[number, token(headers.get(b'warc-refers-to'))] += 1

    def overlap(self):
        result = Counter()
        for (source, digest), n in self.revisit_digests.items():
            files = self.response_files.get(digest, 0)
            if not digest:
                result['noDigest'] += n
            elif not files:
                result['noMatchingResponse'] += n
            elif files & (1 << source):
                result['sameFileIncludingBoth'] += n
            else:
                result['otherFilesOnly'] += n
        return result

    def finish(self):
        counts = Counter()
        edges = defaultdict(Counter)
        for (source, ref), n in self.pointers.items():
            target = self.index.get(ref)
            if ref is None:
                counts['noRefersToID'] += n
            elif target is None:
                counts['idNotInSet'] += n
            elif target == -1:
                counts['ambiguousID'] += n
            else:
                counts['sameFile' if source == target else 'otherFile'] += n
                edges[source][target] += n
        return dict(matches=counts, filePairs=edges, duplicateRecordIDs=self.duplicates,
                    recordsWithoutID=self.no_id)


def age_group(days):
    if days < 0:
        return 'laterDate'
    if not days:
        return 'sameDay'
    for boundary, name in ((7, '1-7'), (30, '8-30'), (90, '31-90'), (365, '91-365')):
        if days <= boundary:
            return name
    return '366+'


def analyze(files, manifest):
    refs = References()
    totals, dates, hours, days = Counter(), Counter(), Counter(), Counter()
    gaps, ages, protocols, statuses, kinds, blocks = (Counter() for _ in range(6))
    targets, digests, groups = set(), set(), {}
    rows, example = [], []
    truncated = missing_capture = missing_hour = 0
    for number, ((seed, segment), path) in enumerate(files, 1):
        group = groups.setdefault(seed, len(groups)+1)
        print(f'[{number:02}/{len(files)}] Group {group}, segment {segment:05}', file=sys.stderr, flush=True)
        types, local_dates = Counter(), Counter()
        stat = path.stat()
        with path.open('rb') as raw:
            source = DigestReader(raw)
            with gzip.GzipFile(fileobj=source, mode='rb') as stream:
                for h, length, prefix in records(stream):
                    kind = TYPES.get(h[b'warc-type'].lower(), 'other')
                    types[kind] += 1
                    refs.add(h, kind, number)
                    instant = utc(h.get(b'warc-date'))
                    if instant:
                        day = instant.date().isoformat()
                        days[day] += 1
                        if kind in ('response', 'revisit'):
                            hours[instant.isoformat()[:13]] += 1
                    else:
                        missing_capture += 1
                        if kind in ('response', 'revisit'):
                            missing_hour += 1
                    if b'warc-truncated' in h:
                        truncated += 1
                    if kind in ('response', 'revisit'):
                        uri = h.get(b'warc-target-uri', b'')
                        scheme = uri[:8].lower()
                        if scheme.startswith((b'https://', b'http://')):
                            targets.add(token(uri))
                            protocols['https' if scheme.startswith(b'https:') else 'http'] += 1
                        else:
                            protocols['otherOrMissing'] += 1
                    if kind == 'response':
                        status, family = response_info(prefix)
                        statuses[status] += 1
                        kinds[family] += 1
                        blocks[family] += length
                    if kind == 'revisit':
                        field = h.get(b'warc-refers-to-date')
                        original = utc(field)
                        if original:
                            local_dates[original.date().isoformat()] += 1
                            if instant:
                                ages[age_group((instant.date()-original.date()).days)] += 1
                            else:
                                ages['unknownCapture'] += 1
                        else:
                            gaps['missing' if not field else 'invalid'] += 1
                    if types.total() % 50000 == 0:
                        print(f'  {types.total():,} records so far', file=sys.stderr, flush=True)
            require(raw.tell() == stat.st_size, 'Compressed size changed while reading.')
        digest = source.digest.hexdigest()
        require(digest not in digests, 'Duplicate WARC file contents.')
        if manifest:
            require(manifest.get(path.name) == digest, 'Checksum mismatch or missing manifest entry.')
        digests.add(digest)
        require(types['warcinfo'] and types.total() > 1, 'Empty or unexpected archive file.')
        if segment == 0 and types == EXAMPLE_TYPES and local_dates == EXAMPLE_DATES:
            example.append(number)
        rows.append(dict(file=number, group=group, segment=segment, compressedBytes=stat.st_size,
                         recordTypes=types, datedRevisits=local_dates.total(),
                         pre2019=sum(n for d, n in local_dates.items() if d < '2019-01-01')))
        totals.update(types)
        dates.update(local_dates)
        print(f'  {types.total():,} records, {types["revisit"]:,} revisits', file=sys.stderr, flush=True)

    links = refs.finish()
    overlap = refs.overlap()
    require(overlap.total() == totals['revisit'], 'Payload overlap totals did not reconcile.')
    require(dates.total()+gaps.total() == totals['revisit'] == links['matches'].total(),
            'Revisit totals did not reconcile.')
    require(ages.total() == dates.total() and days.total()+missing_capture == totals.total(),
            'Date totals did not reconcile.')
    require(kinds.total() == statuses.total() == totals['response'], 'Response totals did not reconcile.')
    require(protocols.total() == totals['response']+totals['revisit'] == hours.total()+missing_hour,
            'Protocol or hourly totals did not reconcile.')
    return dict(schema=1, collection=8849, job=725731, files=rows, fileCount=len(rows),
                seedGroups=len(groups), compressedBytes=sum(r['compressedBytes'] for r in rows),
                checksumsVerified=bool(manifest), publishedExampleMatches=example,
                totalRecords=totals.total(), recordTypes=totals, recordsByDayUTC=days,
                recordsWithoutValidDate=missing_capture, truncatedRecords=truncated,
                responsesAndRevisitsByHourUTC=hours, responsesAndRevisitsWithoutHour=missing_hour,
                responsesAndRevisitsByScheme=protocols,
                distinctHttpTargets=len(targets), responseStatus=statuses,
                responseFormats=kinds, responseBlockBytesByFormat=blocks,
                revisitDates=dates, undatedRevisits=gaps, revisitAgeDays=ages, revisitIDs=links, revisitResponseDigestOverlap=overlap)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--files', type=int, required=True)
    parser.add_argument('--bytes', type=int, required=True)
    parser.add_argument('--checksums', type=Path)
    args = parser.parse_args()
    try:
        inputs = inventory(args.folder, args.files, args.bytes)
        manifest = checksums(args.checksums)
        report = analyze(inputs, manifest)
    except (gzip.BadGzipFile, EOFError, zlib.error):
        sys.exit('STOP: Damaged or incomplete gzip stream. Check the file indicated above.')
    except OSError as exc:
        sys.exit(f'STOP: File access failed (errno {exc.errno}). Check directory and permissions.')
    except ValueError as exc:
        sys.exit('STOP: '+str(exc))
    matches = report['publishedExampleMatches']
    if len(matches) != 1:
        print('REVIEW: The published example did not match exactly one file. Check before publishing.', file=sys.stderr)
    print(f'Complete: {len(inputs)} files, {report["totalRecords"]:,} records, '
          f'{report["recordTypes"]["revisit"]:,} revisits. Example matches: {matches}', file=sys.stderr)
    print(json.dumps(report, sort_keys=True, separators=(',', ':')))


if __name__ == '__main__':
    main()
