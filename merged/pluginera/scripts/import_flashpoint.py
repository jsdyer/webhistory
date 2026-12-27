"""Produce a small offline index from official Flashpoint SQLite editions."""
from collections import Counter
from contextlib import closing
from datetime import date
from hashlib import file_digest
import json
from pathlib import Path
import re
import sqlite3
import sys
from tempfile import TemporaryDirectory
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
LIBRARIES = ['arcade', 'theatre']
OTHER, MISSING = 'Other publisher labels', 'Uncredited'


def year_of(value, latest):
    if isinstance(value, str) and re.fullmatch(r'[0-9]{4}(?:-[0-9]{2}(?:-[0-9]{2})?)?', value):
        y = int(value[:4])
        if 1900 <= y <= latest:
            return y
    return 0


def digest(file):
    with file.open('rb') as stream:
        return file_digest(stream, 'sha256').hexdigest()


def materialize(cache, spec, fetch):
    name = spec['file']
    if not re.fullmatch(r'[a-zA-Z0-9._-]+\.sqlite', name):
        raise ValueError('Use a local SQLite basename')
    path = cache / name
    if fetch and not path.exists():
        if not spec['url'].startswith('https://download.flashpointarchive.org/'):
            raise ValueError('Only the official Flashpoint distribution is supported')
        cache.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=cache) as tmp:
            stage = Path(tmp) / name
            with urlopen(spec['url'], timeout=150) as resp, stage.open('wb') as out:
                while block := resp.read(1024 * 1024):
                    out.write(block)
            if digest(stage) != spec['sha256']:
                raise ValueError('Edition changed, review the new file before use')
            stage.replace(path)
    if digest(path) != spec['sha256']:
        raise ValueError('Wrong snapshot or incomplete download')
    return path


def extract(conn, spec, publishers, reviewed, index=None):
    latest = date.fromisoformat(spec['date']).year
    conn.execute('pragma trusted_schema=off')
    expected = spec['expected']
    counts = dict(conn.execute('select library, count(*) from game group by library'))
    total = sum(counts.values())
    if counts != expected or set(counts) != set(LIBRARIES):
        raise ValueError('Unexpected library totals')
    if conn.execute('select count(distinct id) from game').fetchone()[0] != total:
        raise ValueError('Duplicate or missing entry ID')

    groups, unusual, examples = Counter(), Counter(), []
    sql = 'select id, library, platformName, publisher, releaseDate from game'
    for key, library, platform, publisher, release in conn.execute(sql):
        if not platform or not platform.strip():
            raise ValueError('Missing primary platform')
        # The database treats primary platform names as case-insensitive.
        platform = {'chime': 'Chime', 'jutvision': 'Jutvision',
                    'quicktime vr': 'QuickTime VR'}.get(platform.casefold(), platform)
        label = publisher if publisher in publishers else OTHER if publisher else MISSING
        year = year_of(release, latest)
        if not year and release:
            unusual[library] += 1
        group = LIBRARIES.index(library), platform, label, year
        groups[group] += 1
        if index is not None:
            if not key or key in index:
                raise ValueError('Missing or repeated stable key')
            index[key] = group
        if key in reviewed and year:
            title = conn.execute('select title from game where id=?', (key,)).fetchone()[0]
            if title == reviewed[key]:
                examples.append([year, title, platform, label, key, library])
    platforms = sorted({k[1] for k in groups}, key=str.casefold)
    if len(set(p.casefold() for p in platforms)) != len(platforms):
        raise ValueError('Review new mixed-case platform names')
    names = sorted({k[2] for k in groups} - {OTHER, MISSING}, key=str.casefold) + [OTHER, MISSING]
    rows = [[lib, platforms.index(p), names.index(n), y, count]
            for (lib, p, n, y), count in sorted(groups.items())]
    if sum(r[-1] for r in rows) != total:
        raise ValueError('Lost entries in aggregation')
    if index is not None:
        positions = {group:i for i,group in enumerate(sorted(groups))}
        for key in index:
            index[key] = positions[index[key]]
    return dict(date=spec['date'], source=spec['url'], totals=counts, unusual=unusual,
                platforms=platforms, publishers=names, examples=sorted(examples), rows=rows)


def transition(left, right, before, after):
    # Only pairs of aggregate cell indexes leave this process.
    pairs = Counter((left[key], right.get(key, -1)) for key in left)
    pairs.update((-1, right[key]) for key in right if key not in left)
    for side, edition in enumerate((before, after)):
        totals = Counter()
        for pair, count in pairs.items():
            if pair[side] != -1:
                totals[pair[side]] += count
        if totals != Counter({i:r[-1] for i,r in enumerate(edition['rows'])}):
            raise ValueError('Unreconciled archive cells')
    return {'from':before['date'], 'to':after['date'],
            'pairs':[[a,b,n] for (a,b),n in sorted(pairs.items())]}


def build(cache, fetch):
    cfg = json.loads((ROOT / 'config/edition.json').read_text())
    publishers = set(cfg['publishers'])
    reviewed = {sample['id']: sample['name'] for sample in cfg['examples']}
    editions, changes, prior = [], [], None
    for spec in cfg['snapshots']:
        path = materialize(cache, spec, fetch)
        with closing(sqlite3.connect(path.resolve().as_uri() + '?mode=ro&immutable=1', uri=True)) as db:
            current = {}
            edition = extract(db, spec, publishers, reviewed, current)
        if prior is not None:
            changes.append(transition(prior, current, editions[-1], edition))
        prior = current
        editions.append(edition)
        print(edition['date'], edition['totals'], 'other dates', dict(edition['unusual']),
              len(edition['platforms']), 'platforms', len(edition['publishers']) - 2, 'publishers',
              len(edition['examples']), 'examples')
    dates = [e['date'] for e in editions]
    if dates != sorted(set(dates)) or not dates:
        raise ValueError('Use a distinct date for each edition, oldest first')
    if set(reviewed) - {r[4] for e in editions for r in e['examples']}:
        raise ValueError('Unknown or renamed featured example')
    data = dict(libraries=LIBRARIES, presets=cfg['presets'], editions=editions,
                columns=['libraryIndex', 'platformIndex', 'publisherIndex', 'releaseYearOrZero', 'entries'])
    data['transitions'] = changes
    output = ROOT / 'web/data/catalogue.json'
    output.parent.mkdir(exist_ok=True)
    stage = output.with_suffix('.tmp')
    stage.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n')
    stage.replace(output)


if __name__ == '__main__':
    build(Path(sys.argv[1]), '--fetch' in sys.argv[2:])
