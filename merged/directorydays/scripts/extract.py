"""Measure DMOZ category membership without retaining URLs, names or descriptions."""
import gzip, re, sys, html, collections
from pathlib import Path
from read_archive import materialize
from urllib.parse import urlsplit
import ipaddress
TOPIC=re.compile(br'^  <Topic r:id="([^"]*)"')
LINK=re.compile(br'^    <link[0-9]* r:resource="([^"]*)"')
HOST=re.compile(r'(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*')
def cleanhost(s):
    try:
        u=urlsplit(html.unescape(s))
        if u.scheme.lower() not in ('http','https') or u.username or u.password:return None
        host=(u.hostname or '').lower().rstrip('.').removeprefix('www.')
        if not host.isascii():host=host.encode('idna').decode()
        if HOST.fullmatch(host):return host
    except (ValueError,UnicodeError):pass
    return None
def extract(cache):
    path=materialize(cache)
    count=collections.Counter()
    tmp=cache/'listings.tmp'
    scope=False
    with gzip.open(path,'rb') as source,tmp.open('w',encoding='utf8') as out:
        for line in source:
            if line.startswith(b'  <Topic '):
                m=TOPIC.match(line)
                if not m:raise ValueError('Topic format changed')
                name=html.unescape(m[1].decode())
                count['topics']+=1
                scope=name.startswith('Top/') and not any(c in name for c in '\t\n\r')
                if scope:
                    count['top_topics']+=1
                    out.write('>'+name[4:]+'\n')
            elif line.startswith(b'    <link'):
                count['links']+=1
                m=LINK.match(line)
                if not m:raise ValueError('Link format changed')
                if not scope:continue
                count['top_links']+=1
                host=cleanhost(m[1].decode())
                if not host:continue
                count['included']+=1
                out.write(host+'\n')
            elif line.startswith(b'  <ExternalPage '):count['descriptions']+=1
    print(count)
    if count['included']<2500000 or count['top_topics']<400000:
        raise ValueError('Incomplete release')
    tmp.replace(cache/'listings.tsv')
    import json
    (cache/'parse.json').write_text(json.dumps(count))
if __name__=='__main__':extract(Path(sys.argv[1]))
