import os,json,pyarrow.compute as pc,pyarrow.dataset as ds,pyarrow.fs as fs,shapely,sys
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE')); f=pc.field
R='overturemaps-us-west-2/release/2026-12-16.0/theme='
def q(path,box,cols=None,extra=None):
    d=ds.dataset(R+path,filesystem=s3,format='parquet'); e=(f('bbox','xmin')<box[2])&(f('bbox','xmax')>box[0])&(f('bbox','ymin')<box[3])&(f('bbox','ymax')>box[1])
    if extra is not None: e=e&extra
    return d.to_table(filter=e,columns=cols)
if __name__=='__main__':
    k=sys.argv[1]
    if k=='land':
        t=q('base/type=land/',(-6.4,54.75,-2.3,57.0),['id','names','subtype','class','elevation','wikidata','source_tags','geometry'],f('class').isin(['peak','hill','volcano','ridge','saddle','mountain_range','cliff'])); 
        o=[]
        for r in t.to_pylist():
            g=shapely.from_wkb(r['geometry']); c=g.representative_point(); n=r['names'] or {}
            o.append(dict(id=r['id'],n=n.get('primary'),alt=n.get('common'),rules=n.get('rules'),cls=r['class'],ele=r['elevation'],w=r['wikidata'],tags=dict(r['source_tags'] or []),ll=[c.x,c.y],t=g.geom_type))
        json.dump(o,open('peaks.json','w'),ensure_ascii=False); print(len(o))
    if k=='water':
        t=q('base/type=water/',(-4.55,55.75,-4.05,55.98),['id','names','subtype','class','geometry']); import pickle; pickle.dump([(r['names'] and r['names']['primary'],r['subtype'],r['class'],r['geometry']) for r in t.to_pylist()],open('water.pkl','wb')); print(t.num_rows)
    if k=='bld':
        for typ,x in(('building','has_parts'),('building_part','building_id')):
            c=['id','names','height','min_height','num_floors','roof_shape','roof_height','geometry','is_underground',x]+(['class'] if typ=='building' else [])
            t=q(f'buildings/type={typ}/',(-4.55,55.75,-4.02,55.98),c); import pyarrow.parquet as pq; pq.write_table(t,typ+'.pq'); print(typ,t.num_rows)
