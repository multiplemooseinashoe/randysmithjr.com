from names import q,pc
import pickle,shapely,pyarrow.dataset as ds
t=q('base/type=infrastructure/',(-4.50,55.80,-4.12,55.95),['names','subtype','class','height','geometry']).to_pylist()
pickle.dump([(r['names'] and r['names']['primary'],r['subtype'],r['class'],r['height'],r['geometry']) for r in t],open('infra.pkl','wb')); print(len(t))
