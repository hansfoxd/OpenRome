"""Fetches one Overture Maps layer for the plan area from the public S3 bucket.

Overture republishes OpenStreetMap data as GeoParquet. Only the row groups whose
bounding boxes touch the plan area are downloaded.

  python3 fetch_overture.py theme=base/type=water in/water.parquet id,bbox,geometry,subtype,class,names,sources
  python3 fetch_overture.py theme=buildings/type=building in/bld.parquet id,bbox,geometry,names,height
  python3 fetch_overture.py theme=base/type=land_use in/landuse.parquet id,bbox,geometry,names,class,subtype
"""
import io, sys, re, json, requests, pyarrow.parquet as pq, pyarrow as pa
S=requests.Session()
BASE="https://overturemaps-us-west-2.s3.amazonaws.com/"
class RF(io.RawIOBase):
    def __init__(s,url):
        s.url=url; s.pos=0
        r=S.head(url,timeout=60); s.size=int(r.headers['Content-Length'])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.pos
    def seek(s,o,w=0):
        s.pos = o if w==0 else (s.pos+o if w==1 else s.size+o); return s.pos
    def read(s,n=-1):
        if n<0: n=s.size-s.pos
        if n==0 or s.pos>=s.size: return b''
        r=S.get(s.url,headers={'Range':'bytes=%d-%d'%(s.pos,min(s.size,s.pos+n)-1)},timeout=300)
        s.pos+=len(r.content); return r.content
    def readinto(s,b):
        d=s.read(len(b)); b[:len(d)]=d; return len(d)
def keys(prefix):
    out=[];tok=None
    while True:
        u=BASE+"?list-type=2&prefix="+prefix+("&continuation-token="+requests.utils.quote(tok,safe='') if tok else "")
        t=S.get(u,timeout=60).text
        out+=re.findall(r"<Key>([^<]+parquet)</Key>",t)
        m=re.search(r"<NextContinuationToken>([^<]+)<",t)
        if not m: break
        tok=m.group(1)
    return out
RELEASE = "release/2026-12-16.0/"
W,Sx,E,N=12.44,41.87,12.53,41.92  # lon, lat box a little wider than the plan
def run(theme_type,outp,cols):
    tabs=[]
    for k in keys(RELEASE+theme_type+"/"):
        f=pq.ParquetFile(io.BufferedReader(RF(BASE+k),buffer_size=1<<20))
        md=f.metadata; names=[md.schema.column(i).path for i in range(md.num_columns)]
        ix={n:names.index(n) for n in ('bbox.xmin','bbox.xmax','bbox.ymin','bbox.ymax')}
        rgs=[]
        for g in range(md.num_row_groups):
            rg=md.row_group(g)
            st={n:rg.column(i).statistics for n,i in ix.items()}
            if st['bbox.xmin'].min<=E and st['bbox.xmax'].max>=W and st['bbox.ymin'].min<=N and st['bbox.ymax'].max>=Sx: rgs.append(g)
        print(k[-60:],md.num_row_groups,rgs,flush=True)
        for g in rgs:
            t=f.read_row_group(g,columns=cols)
            b=t.column('bbox').combine_chunks()
            import pyarrow.compute as pc
            m=pc.and_(pc.and_(pc.less_equal(pc.struct_field(b,'xmin'),E),pc.greater_equal(pc.struct_field(b,'xmax'),W)),pc.and_(pc.less_equal(pc.struct_field(b,'ymin'),N),pc.greater_equal(pc.struct_field(b,'ymax'),Sx)))
            t=t.filter(m)
            if t.num_rows: tabs.append(t)
    t=pa.concat_tables(tabs); pq.write_table(t,outp); print(outp,t.num_rows)
run(sys.argv[1],sys.argv[2],sys.argv[3].split(','))
