"""Make one validated, offline historical edition from HTTP Archive report JSON."""
import datetime as dt
import gzip
import json
import math
from pathlib import Path
import sys
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CUTOFF = '2026-11-01'
BASE = 'https://cdn.httparchive.org/reports/'
PERCENTILES = ('p10','p25','p50','p75','p90')
REPORTS = {
    'page-weight': [
        ('bytesTotal','Whole page','KB','All transferred resources requested by the page, including images, scripts and stylesheets.'),
        ('bytesJs','JavaScript','KB','External script transfers, including JSON under the archive classification. Inline scripts are part of HTML.'),
        ('bytesImg','Images','KB','Transferred image files requested by a page.'),
        ('bytesFont','Fonts','KB','Transferred font files requested by a page.'),
        ('bytesCss','Stylesheets','KB','CSS files requested by a page. Styles embedded in the document are counted with HTML.'),
        ('bytesHtml','HTML','KB','The transfer size of HTML documents requested by a page.'),
        ('reqTotal','All requests','requests','The number of resources requested by a page.'),
        ('reqJs','Script requests','requests','How many external scripts a page requested, including resources classified as JSON.')
    ],
    'state-of-the-web': [
        ('pctHttps','HTTPS requests','%','Share of requests sent to an HTTPS URL. One page can make many requests.'),
        ('h2','HTTP/2 use','%','Share of requests that used HTTP/2 during the crawl. A fresh browser may use this protocol before learning that HTTP/3 is available.'),
        ('h3','HTTP/3 support','%','Share of requests with HTTP/3 support. A browser can use HTTP/2 for a request even if the server supports HTTP/3. The two percentages can overlap.'),
        ('fontDisplay','Visible text during font loading','%','Share of pages passing the Lighthouse check for keeping text visible while fonts load.'),
        ('numUrls','URLs tested','URLs','Size of the crawl sample. This count helps explain why the web being measured changes over time.')
    ],
    'state-of-images': [
        ('imgLazy','Lazy loading','%','Share of pages using the native loading=lazy attribute on images so the browser can defer loading them.')
    ],
    'progressive-web-apps': [
        ('swControlledPages','Service workers','%','Share of pages where Chrome reported a service worker in control. A service worker can handle requests even when connectivity is poor.')
    ]
}


def rows(raw, fields):
    records = {}
    for row in raw:
        date = dt.date.fromisoformat(row['date'].replace('_','-')).isoformat()
        if date > CUTOFF:
            continue
        index = ('desktop','mobile').index(row['client'])
        pair = records.setdefault(date,[None,None])
        values = [row[key] for key in fields]
        if pair[index] is not None or values != sorted(values):
            raise ValueError('Duplicate or unordered report')
        if not all(type(x) in (float,int) and math.isfinite(x) and x >= 0 for x in values):
            raise ValueError('Invalid measurement')
        if fields[0] == 'percent' and values[0] > 100:
            raise ValueError('Invalid share')
        pair[index] = values
    return dict(sorted(records.items()))


def collect(folder=None):
    metrics = {}
    for report, definitions in REPORTS.items():
        for key, name, unit, note in definitions:
            url = BASE + key + '.json'
            if folder:
                body = (Path(folder) / (key+'.json')).read_bytes()
            else:
                with urlopen(Request(url,headers={'User-Agent':'CoolCode Web History (https://coolcode.ca/webhistory/)'}), timeout=60) as response:
                    body = response.read()
            raw = json.loads(gzip.decompress(body) if body.startswith(b'\x1f\x8b') else body)
            fields = {'%':['percent'],'URLs':['urls']}.get(unit, PERCENTILES)
            data = rows(raw,fields)
            # This retired audit stops before the rest of the archive.
            last = '2025-11-01' if key=='fontDisplay' else CUTOFF
            if len(data)<20 or not all(data.get(last,[None,None])):
                raise ValueError('Incomplete edition for '+key)
            metrics[key] = dict(name=name, unit=unit, note=note, fields=fields, rows=data, source=url, report=report)
    return dict(cutoff=CUTOFF, metrics=metrics)


if __name__=='__main__':
    edition = collect(sys.argv[1] if len(sys.argv)>1 else None)
    path = ROOT/'web/data.json'
    if path.is_file():
        old = json.loads(path.read_text())
        for k,metric in old['metrics'].items():
            for day,pair in metric['rows'].items():
                if any(v is not None and edition['metrics'][k]['rows'][day][i] is None for i,v in enumerate(pair)):
                    raise ValueError('Lost coverage for '+k)
    temp = path.with_suffix('.part')
    temp.write_text(json.dumps(edition,separators=(',',':'))+'\n')
    temp.replace(path)
    print('Saved',len(edition['metrics']),'series with',sum(sum(bool(x) for x in pair) for m in edition['metrics'].values() for pair in m['rows'].values()),'crawl results')
