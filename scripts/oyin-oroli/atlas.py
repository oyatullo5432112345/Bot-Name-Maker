# osimlik.py suratlarini bitta rasmga yig'adi: python atlas.py <papka> -> osimlik.png va osimlik.json (o'rni, kattaligi)
import sys,json,glob,os
from PIL import Image,ImageFilter
D=sys.argv[1]; E=2048; L=[]
for f in sorted(glob.glob(D+'/*.json')):
    n=os.path.basename(f)[:-5]
    if n=='osimlik': continue
    j=json.load(open(f)); g=Image.open(f'{D}/{n}.png').convert('RGBA'); W,H=g.size; b=g.getchannel('A').point(lambda a:255 if a>10 else 0).getbbox(); b=(max(0,b[0]-2),max(0,b[1]-2),min(W,b[2]+2),min(H,b[3]+2)); g=g.crop(b); u,v=j['w']/W,j['h']/H
    L.append((n,g,j['x']+b[0]*u,j['y']+(H-b[3])*v,g.width*u,g.height*v))
L.sort(key=lambda q:-q[1].height); x=y=8; q=0; A=Image.new('RGBA',(E,E),(0,0,0,0)); R={}
for n,g,X,Y,w,h in L:
    if x+g.width+8>E: x=8; y+=q+8; q=0
    assert y+g.height+8<=E,'sig\'madi'; A.paste(g,(x,y)); R[n]=[x/E,1-(y+g.height)/E,g.width/E,g.height/E]+[round(k,4) for k in(X,Y,w,h)]; x+=g.width+8; q=max(q,g.height)
H=min(E,(y+q+8+255)//256*256)
# shaffof joylarga qo'shni rang yoyiladi: chetida qora hoshiya chiqmaydi
rgb=A.convert('RGB'); a=A.getchannel('A'); fon=Image.new('RGB',(E,E),(70,95,45)); qat=Image.composite(rgb,fon,a.point(lambda v:255 if v>60 else 0))
for r in (12,5,2):
    b=A.copy(); pr=Image.merge('RGBA',[Image.composite(c,Image.new('L',(E,E),0),a) for c in rgb.split()]+[a]).filter(ImageFilter.GaussianBlur(r)); al=pr.getchannel('A')
    import numpy as np; p=np.asarray(pr).astype(float); o=np.clip(p[...,:3]*255/np.maximum(p[...,3:],1),0,255); m=np.asarray(al)>6; f=np.asarray(fon).copy(); f[m]=o[m].astype('uint8'); fon=Image.fromarray(f)
m=np.asarray(a)>200; f=np.asarray(fon).copy(); f[m]=np.asarray(rgb)[m]
O=np.dstack([f,np.asarray(a)])[:H]; Image.fromarray(O.astype('uint8'),'RGBA').save(D+'/osimlik.png'); k=E/H
json.dump({n:[round(v[0],5),round((v[1]-(1-1/k))*k,5),round(v[2],5),round(v[3]*k,5)]+v[4:] for n,v in R.items()},open(D+'/osimlik.json','w')); print(H,len(R))
