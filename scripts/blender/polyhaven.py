# Poly Haven (https://polyhaven.com, CC0) modeli, sirti yoki osmonini yuklaydi: python -I polyhaven.py <papka> 1k|2k|4k <nom>...  Sirtlar "t" nomli papkaga (rang, gad, nor)
import json,sys,os,urllib.request,hashlib
from concurrent.futures import ThreadPoolExecutor as E
D,Q=sys.argv[1:3]
def g(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 asset-fetch'}),timeout=40).read()
        except Exception as e: x=e
    raise x
def bir(a):
    try:
        f=json.loads(g('https://api.polyhaven.com/files/'+a)); d=f'{D}/{a}'; os.makedirs(d,exist_ok=True)
        if 'gltf' in f and not D.endswith('/t'): q=f['gltf'].get(Q) or f['gltf']['1k']; q=q['gltf']; L=[(a+'.gltf',q['url'])]+[(k,v['url']) for k,v in q['include'].items()]
        elif 'hdri' in f: L=[(a+'.hdr',f['hdri'][Q]['hdr']['url'])]
        else: L=[(f'{n}.jpg',f[k][Q]['jpg']['url']) for n,k in (('rang','Diffuse'),('gad','Rough'),('nor','nor_gl')) if k in f]
        t=0
        for n,u in L:
            assert '..' not in n and not n.startswith('/') and u.startswith('https://dl.polyhaven.org/'); p=f'{d}/{n}'; os.makedirs(os.path.dirname(p),exist_ok=True)
            if not os.path.exists(p): open(p,'wb').write(g(u))
            t+=os.path.getsize(p)
        return a,t//1024
    except Exception as e: return a,repr(e)[:150]
with E(6) as x:
    for r in x.map(bir,sys.argv[3:]): print(*r)
