"""Extract the original RDF gzip from its WARC response. No archived sites are visited."""
import gzip
import os
from pathlib import Path
import re
import shutil
import sys
import subprocess

URL = "https://archive.org/download/dmoz-rdf-20150327/dmoz-rdf-00000.warc.gz"
# From dmoz-rdf-00000.warc.os.cdx.gz, including WARC and HTTP headers.
RECORDS = {"con": (87587390,264952305,"content"),"str": (11921,87573960,"structure")}

def materialize(cache, key="con"):
    cache.mkdir(parents=True, exist_ok=True)
    start, length, kind = RECORDS[key]
    target = cache/(kind+".rdf.gz")
    if target.exists():
        return target
    dest = cache/(kind+".warc.gz")
    with dest.open('wb') as out:
        step=8*1024*1024
        for offset in range(0, length, step):
            n=min(length-offset,step)
            part=cache/(key+str(offset//step or ''))
            bounds=f'{start+offset}-{start+offset+n-1}'
            header=part.with_suffix('.headers')
            if not part.exists():
                subprocess.run(['curl','-fsSL','--max-time','150','--retry','2','-D',str(header),'--range',bounds,URL,'-o',str(part)],check=True)
            if part.stat().st_size!=n or 'content-range: bytes '+bounds+'/' not in header.read_text().lower():
                raise ValueError("Wrong WARC range for "+str(part))
            with part.open('rb') as f:
                shutil.copyfileobj(f,out)
    with gzip.open(dest,'rb') as f:
        def headers():
            lines=[]
            for line in f:
                if line==b'\r\n':return b''.join(lines)
                lines.append(line)
                if len(lines)>150:break
            raise ValueError("Invalid WARC")
        record=headers()
        if ('/rdf/'+kind+'.rdf.u8.gz').encode() not in record or b'200 OK' not in headers():
            raise ValueError('Wrong record')
        payload=target.with_suffix('.part')
        with payload.open('wb') as out:
            shutil.copyfileobj(f,out)
        with payload.open('rb+') as out:
            out.seek(-4,os.SEEK_END)
            if out.read()!=b'\r\n\r\n':raise ValueError("WARC trailer")
            out.truncate(out.tell()-4)
        with gzip.open(payload,'rb') as inp:
            if b'Generated at 2015-03-22' not in inp.read(500):raise ValueError("Unexpected edition")
            while inp.read(1<<20):pass  # verify the inner stream and its checksum
        payload.replace(target)
    return target

if __name__=='__main__':
    print(materialize(Path(sys.argv[1]),sys.argv[2] if len(sys.argv)>2 else 'con'))
