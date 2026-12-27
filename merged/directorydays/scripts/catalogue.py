"""Turn an extracted listing stream into a small category guide and exact host index."""
import gzip, json, sys, zlib
from pathlib import Path
from collections import Counter,defaultdict
from contextlib import ExitStack
from urllib.request import urlretrieve

RANK='N4ZGW'
SPLIT=64
WEB=Path(__file__).resolve().parents[1]/'web/data'
def branch(name):
    parts=name.split('/')
    if parts[:3]==['Regional','North_America','Canada']:
        if len(parts)>=7 and parts[4]=='Localities':return '/'.join(parts[:5]+[parts[6]])
        return '/'.join(parts[:5])
    if parts[:2] in [['Computers','Internet'],['Games','Video_Games'],['Computers','Software']]:
        return '/'.join(parts[:4])
    return '/'.join(parts[:3])
def shard(host,split=SPLIT):
    # JS implements the same non-cryptographic polynomial bucket function.
    code=0
    for c in host:code=(code*31+ord(c))%split
    return code
def suffix(host):
    return {'.com':0,'.org':1,'.net':2,'.ca':3}.get(host[host.rfind('.'):],4)
def ranking(cache):
    path=cache/(RANK+'.csv')
    if not path.exists():urlretrieve('https://tranco-list.eu/download/'+RANK+'/1000000',path)
    with path.open('rb') as f:
        ranks={line.decode().strip().split(',')[1] for line in f}
    if len(ranks)!=1000000:raise ValueError("Check reference list")
    return ranks
def compact(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':'))
def write_gzip(path,txt):
    path.write_bytes(gzip.compress(txt.encode('utf-8'),compresslevel=6,mtime=0))
def build(cache):
    ranks=ranking(cache)
    stats=json.loads((cache/'parse.json').read_text())
    folders=defaultdict(lambda:len(folders))
    sources=Counter()
    paths=[cache/f'group{i}' for i in range(SPLIT)]
    WEB.mkdir(exist_ok=True)
    count=0
    with ExitStack() as stack:
        outs=[stack.enter_context(p.open('w')) for p in paths]
        for line in (cache/'listings.tsv').open(encoding='utf8'):
            value=line.rstrip('\n')
            if value.startswith('>'):
                code=folders[branch(value[1:])]
                sources[code]+=1
            else:
                outs[shard(value)].write(f'{value}\t{code}\n')
                count+=1
    if count!=stats['included'] or sum(sources.values())!=stats['top_topics']:
        raise ValueError('Unreconciled listing stream')
    print('classifying',count,'across',len(folders),'groups',flush=True)
    def parents(name):
        yield ''
        parts=name.split('/')
        for i in range(1,len(parts)+1):yield '/'.join(parts[:i])
    # IDs are stable for this edition. Parent paths need a row even with no direct links.
    lineage={i:[folders[x] for x in parents(name)] for name,i in list(folders.items())}
    topics=[0]*len(folders)
    for i,n in sources.items():
        for j in lineage[i]:topics[j]+=n
    records=[[0]*9 for _ in folders]
    sample=[[]for _ in folders]
    for i,path in enumerate(paths):
        rows=defaultdict(list)
        for line in path.open():
            host,n=line.rstrip().split('\t')
            rows[host].append(int(n))
        lookup={}
        for host in sorted(rows):
            values=rows[host]
            match=int(host in ranks)
            # Keep at most 25 distinct branch links for an individual lookup.
            # The aggregate counts always use every listing.
            unique=sorted(set(values))
            lookup[host]=[len(values),len(unique),match,*unique[:25]]
            indices=set()
            t=suffix(host)+4
            for leaf in values:
                for ix in lineage[leaf]:
                    r=records[ix]
                    r[0]+=1
                    r[1]+=match
                    r[t]+=1
                    indices.add(ix)
            for j in indices:
                records[j][2]+=1
                records[j][3]+=match
                # A bounded stable selection, independent of input order.
                score=zlib.crc32(host.encode())
                choices=sample[j]
                if len(choices)<8 or choices[-1][0]>score:
                    choices.append((score,host))
                    choices.sort()
                    if len(choices)>8:choices.pop()
        write_gzip(WEB/f'hosts-{i:02d}.bin',compact(lookup))
    rows=[[name,topics[ix],*records[ix],*[h for _,h in sample[ix]]] for name,ix in folders.items()]
    if records[folders['']][0]!=count:raise ValueError('Rollup lost records')
    print('root',rows[folders['']][:11],flush=True)
    result={'date':'2015-03-22','rankDate':'2026-12-23','reference':RANK,'stats':stats,'shards':SPLIT,'rows':rows}
    (WEB/'directory.json').write_text(compact(result)+'\n')
if __name__=='__main__':build(Path(sys.argv[1]))
