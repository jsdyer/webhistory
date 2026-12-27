"""Summarize Canadian DMOZ Localities directly, before the general-purpose rollup."""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

from catalogue import WEB, compact

ROOT = 'Regional/North_America/Canada/'


def locality(topic):
    if not topic.startswith(ROOT):
        return None
    parts = topic[len(ROOT):].split('/')
    if len(parts) < 3 or parts[1] != 'Localities':
        return None
    # Some provinces group by initial, others file directly by place name.
    index = 3 if len(parts[2]) == 1 and parts[2].isalpha() else 2
    if index >= len(parts):
        return None
    return parts[0], '/'.join(parts[2:index+1])


def counts(hosts):
    result = Counter(host.rsplit('.', 1)[-1] for host in hosts)
    return [sum(result.values()),result['ca'],result['com']]


def duplicate(hosts):
    top, count = min(Counter(hosts).items(), key=lambda item: (-item[1], item[0]))
    return [top,count] if count > 1 else []


def places(lines):
    region_hosts = defaultdict(list)
    place_hosts = defaultdict(list)
    province = key = None
    for raw in lines:
        value = raw.rstrip('\n')
        if value.startswith('>'):
            topic = value[1:]
            province = key = None
            if topic.startswith(ROOT):
                segments = topic[len(ROOT):].split('/')
                if len(segments) > 1 and segments[1] == 'Localities':
                    province = segments[0]
                    key = locality(topic)
        elif province:
            region_hosts[province].append(value)
            if key:
                place_hosts[key].append(value)
    rows = [[region, path, *counts(hosts), *counts(set(hosts)), *duplicate(hosts)]
            for (region, path), hosts in sorted(place_hosts.items())]
    return rows, region_hosts


def build(cache):
    base = json.loads((WEB/'directory.json').read_text())
    if json.loads((cache/'parse.json').read_text()) != base['stats']:
        raise ValueError('Wrong source edition or count mismatch')
    branches = {r[0]: r for r in base['rows']}
    with (cache/'listings.tsv').open(encoding='utf8') as source:
        rows, region_hosts = places(source)
    if not rows:
        raise ValueError('No locality rows')
    parents = {path[len(ROOT):].split('/')[0] for path, row in branches.items()
               if path.startswith(ROOT) and path.endswith('/Localities') and path.count('/') == 4 and row[2]}
    if set(region_hosts) != parents:
        raise ValueError('Region set changed')
    for region, hosts in region_hosts.items():
        folder = branches[ROOT+region+'/Localities']
        if counts(hosts) != [folder[2],folder[9],folder[6]] or len(set(hosts)) != folder[4]:
            raise ValueError('Locality totals differ in '+region)
    if len(set((r[0],r[1].split('/')[-1]) for r in rows)) != len(rows):
        raise ValueError('Place labels within a province must be unique')
    unassigned = sum(len(hosts) for hosts in region_hosts.values())-sum(r[2] for r in rows)
    result = dict(date=base['date'],root=ROOT,unassigned=unassigned,rows=rows)
    tmp = WEB/'localities.tmp'
    tmp.write_text(compact(result)+'\n',encoding='utf8')
    tmp.replace(WEB/'localities.json')
    print(len(rows),'places,',sum(r[2] for r in rows),'listings,',unassigned,'outside named folders')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
