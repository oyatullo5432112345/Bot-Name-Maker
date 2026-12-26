# Natural Earth (world-atlas) -> globus xaritasi
import json,sys
from PIL import Image,ImageDraw,ImageFilter,ImageChops
import numpy as np, colorsys
t=json.load(open(sys.argv[1])); sx,sy=t['transform']['scale']; tx,ty=t['transform']['translate']; A=[]
for a in t['arcs']:
    x=y=0; q=[]
    for dx,dy in a: x+=dx;y+=dy; q.append((x*sx+tx,y*sy+ty))
    A.append(q)
W,H=4096,2048; im=Image.new('RGB',(W,H),(196,214,206)); d=ImageDraw.Draw(im)
def ring(r):
    p=[]
    for i in r: s=A[i] if i>=0 else A[~i][::-1]; p+=s[1:] if p else s
    o=0;v=[];l=None
    for x,y in p:
        if l is not None and abs(x-l)>180: o+=360 if x<l else -360
        l=x; v.append((x+o,y))
    if abs(v[-1][0]-v[0][0])>180: v+=[(v[-1][0],-90),(v[0][0],-90)]
    return [((x+180)/360*W,(90-y)/180*H) for x,y in v]
def uch(q): return [[(x+k*W,y) for x,y in q] for k in (-1,0,1)]
R=[(233,206,150),(222,178,132),(206,196,140),(228,190,168),(190,190,140),(226,214,176)]
G=t['objects']['countries']['geometries']
for lon in range(0,360,15): d.line((lon/360*W,0,lon/360*W,H),fill=(168,192,186),width=2)
for lat in range(0,180,15): d.line((0,lat/180*H,W,lat/180*H),fill=(168,192,186),width=2)
L=Image.new('L',(W,H),0); dl=ImageDraw.Draw(L)
for i,g in enumerate(G):
    P=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]
    for p in P:
        [(d.polygon(q,fill=R[(i*7+3)%6]),dl.polygon(q,fill=255)) for q in uch(ring(p[0]))]
for i,g in enumerate(G):
    P=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]
    for p in P:
        for r in p: [d.line(q,fill=(120,84,52),width=3) for q in uch(ring(r))]
q=np.asarray(im).astype(float); s=np.asarray(L.filter(ImageFilter.GaussianBlur(14))).astype(float)/255; m=np.asarray(L)>0
k=np.where(m,1,1-.35*np.clip(s*1.6,0,1)); q*=k[...,None]; n=np.random.default_rng(3).normal(0,1,(64,128)); n=np.asarray(Image.fromarray(n.astype('f')).resize((W,H),3)); q*=(1+.035*n)[...,None]; q*=np.array([.92,.86,.74])
Image.fromarray(np.clip(q,0,255).astype('uint8')).save(sys.argv[2])
